import type { AspectRatio } from "@/lib/promptGenerator";
import {
  isDisplayableImageSrc,
  normalizeDisplayImageSrc,
  summarizeImageSrc,
} from "@/lib/imageUrl";
import {
  createImageResult,
  type GenerateImagesInput,
  type ImageProvider,
  type ImageResult,
} from "@/lib/providers/types";
import { countReferenceImages } from "@/lib/providers/referenceImages";
import {
  buildGeminiGenerateContentEndpoint,
  validateGeminiImageModel,
  resolveGeminiImageModel,
  isGeminiImageCapableModelId,
  type GeminiModelValidation,
} from "@/lib/providers/geminiModels";
import type { OutputQuality } from "@/lib/promptGenerator";
import { mapOutputQualityToGeminiImageSize } from "@/lib/outputQualitySettings";
import { PRODUCT_SURFACE_LOCK_SUMMARY } from "@/lib/productSurfaceLock";
import type { GoogleErrorPayload } from "@/lib/geminiProviderDiagnostics";

type GeminiPart = Record<string, unknown>;

type GeminiResponse = GoogleErrorPayload & {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
};

export type GeminiProviderDebugInfo = {
  requestedModel: string;
  validatedModel: string;
  endpoint: string;
};

function readInlineData(part: GeminiPart): { mimeType: string; data: string } | null {
  const inline = (part.inlineData ?? part.inline_data) as
    | {
        mimeType?: string;
        mime_type?: string;
        data?: string;
      }
    | undefined;

  if (!inline?.data?.trim()) return null;

  return {
    mimeType: inline.mimeType ?? inline.mime_type ?? "image/png",
    data: inline.data.trim(),
  };
}

function readFileData(part: GeminiPart): string | null {
  const file = (part.fileData ?? part.file_data) as
    | {
        fileUri?: string;
        file_uri?: string;
      }
    | undefined;

  const uri = file?.fileUri ?? file?.file_uri;
  return uri?.trim() || null;
}

export function extractGeminiImageSrcFromParts(parts: GeminiPart[]): string | null {
  for (const part of parts) {
    const inline = readInlineData(part);
    if (inline) {
      return normalizeDisplayImageSrc(
        `data:${inline.mimeType};base64,${inline.data}`,
      );
    }

    const fileUri = readFileData(part);
    if (fileUri) {
      return normalizeDisplayImageSrc(fileUri);
    }
  }

  return null;
}

export function extractGeminiImageSrc(payload: GeminiResponse): string | null {
  for (const candidate of payload.candidates ?? []) {
    const parts = candidate.content?.parts ?? [];
    const src = extractGeminiImageSrcFromParts(parts);
    if (src) return src;
  }

  return null;
}

function mapGeminiAspectRatio(aspectRatio: AspectRatio): string {
  switch (aspectRatio) {
    case "16:9":
      return "16:9";
    case "9:16":
      return "9:16";
    case "4:5":
      return "4:5";
    case "1:1":
    default:
      return "1:1";
  }
}

function supportsGeminiImageConfig(modelName: string): boolean {
  const trimmed = modelName.trim();
  return (
    isGeminiImageCapableModelId(trimmed) || /gemini-3(?:\.|-)/.test(trimmed)
  );
}

function dataUrlToInlinePart(dataUrl: string): GeminiPart | null {
  const match = dataUrl.match(/^data:(image\/[^;]+);base64,(.+)$/);
  if (!match?.[1] || !match[2]) return null;

  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

function buildGeminiPromptParts(
  prompt: string,
  input: GenerateImagesInput,
): GeminiPart[] {
  const parts: GeminiPart[] = [];
  const productRefs = input.productReferenceImageDataUrls ?? [];
  const creativeRefs = input.creativeReferenceImageDataUrls ?? [];
  const legacyRefs =
    productRefs.length === 0 &&
    creativeRefs.length === 0 &&
    input.referenceImageDataUrls?.length
      ? input.referenceImageDataUrls
      : [];

  if (productRefs.length > 0) {
    parts.push({ text: PRODUCT_SURFACE_LOCK_SUMMARY });
    parts.push({
      text: `PRODUCT IMAGES (WHAT — ${productRefs.length} image${productRefs.length === 1 ? "" : "s"}): The supplied product completely replaces any product in the reference images. These images are the sole authority for product identity, shape, materials, gloss, texture, surface finish, gemstone appearance, pearl luster, colors, and details. Do not recreate or restyle the product — photograph the exact manufactured object.`,
    });
    for (const dataUrl of productRefs) {
      const inlinePart = dataUrlToInlinePart(dataUrl);
      if (inlinePart) parts.push(inlinePart);
    }
  }

  if (creativeRefs.length > 0) {
    parts.push({
      text: `CREATIVE REFERENCE IMAGES (HOW — ${creativeRefs.length} image${creativeRefs.length === 1 ? "" : "s"}): Use only for composition, camera, lighting, environment, styling, and product scale. Do not copy reference product materials, gloss, texture, or surface finish. Remove and replace any products shown in these images with the supplied product only.`,
    });
    for (const dataUrl of creativeRefs) {
      const inlinePart = dataUrlToInlinePart(dataUrl);
      if (inlinePart) parts.push(inlinePart);
    }
  }

  if (legacyRefs.length > 0) {
    for (const dataUrl of legacyRefs) {
      const inlinePart = dataUrlToInlinePart(dataUrl);
      if (inlinePart) parts.push(inlinePart);
    }
  }

  parts.push({ text: prompt });
  return parts;
}

function buildGeminiGenerationConfig(
  modelName: string,
  aspectRatio: AspectRatio,
  outputQuality: OutputQuality,
): Record<string, unknown> {
  const config: Record<string, unknown> = {
    responseModalities: ["TEXT", "IMAGE"],
  };

  if (supportsGeminiImageConfig(modelName)) {
    const imageConfig = {
      aspectRatio: mapGeminiAspectRatio(aspectRatio),
      imageSize: mapOutputQualityToGeminiImageSize(outputQuality),
    };
    config.imageConfig = imageConfig;
    console.log("[generation] gemini imageConfig", imageConfig);
  }

  return config;
}

export class GeminiImageProvider implements ImageProvider {
  readonly name = "gemini" as const;
  private validation: GeminiModelValidation | null = null;
  private lastDebugInfo: GeminiProviderDebugInfo | null = null;

  constructor(
    private readonly apiKey: string,
    private readonly modelName: string,
  ) {}

  getDebugInfo(): GeminiProviderDebugInfo | null {
    return this.lastDebugInfo;
  }

  private async resolveValidation(): Promise<GeminiModelValidation> {
    if (this.validation) return this.validation;

    const requestedModel = resolveGeminiImageModel(this.modelName);
    this.validation = await validateGeminiImageModel(
      this.apiKey,
      requestedModel,
    );
    return this.validation;
  }

  async generateImages(input: GenerateImagesInput): Promise<ImageResult[]> {
    const { requestedModel, validatedModel } = await this.resolveValidation();
    const endpoint = buildGeminiGenerateContentEndpoint(
      validatedModel,
      this.apiKey,
    );

    this.lastDebugInfo = {
      requestedModel,
      validatedModel,
      endpoint,
    };

    console.log("[gemini]", {
      requestedModel,
      validatedModel,
      endpoint,
    });

    const results: ImageResult[] = [];

    for (const prompt of input.prompts) {
      const referenceCounts = countReferenceImages(input);

      console.log("[gemini-request]", {
        model: validatedModel,
        endpoint,
        aspectRatio: input.aspectRatio,
        outputQuality: input.outputQuality,
        ...referenceCounts,
        promptLength: prompt.length,
      });

      const generationConfig = buildGeminiGenerationConfig(
        validatedModel,
        input.aspectRatio,
        input.outputQuality,
      );

      console.log("[generation] provider request", {
        provider: "gemini",
        model: validatedModel,
        aspectRatio: input.aspectRatio,
        outputQuality: input.outputQuality,
        generationConfig,
      });

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: buildGeminiPromptParts(prompt, input),
            },
          ],
          generationConfig,
        }),
      });

      console.log("[gemini-response]", {
        status: response.status,
        statusText: response.statusText,
      });

      if (!response.ok) {
        const raw = await response.text();
        console.log("[gemini-error-raw]", raw);
        throw new Error(raw);
      }

      const payload = (await response.json()) as GeminiResponse;

      const src = extractGeminiImageSrc(payload);

      console.log("[gemini] extracted src", summarizeImageSrc(src));

      if (!src || !isDisplayableImageSrc(src)) {
        console.error("[gemini] no displayable image in response parts", {
          parts: payload.candidates?.[0]?.content?.parts,
        });
        throw new Error("Gemini returned no image data.");
      }

      results.push(createImageResult(this.name, prompt, src));
    }

    return results;
  }
}

export function createGeminiProvider(
  apiKey: string,
  modelName: string,
): GeminiImageProvider {
  return new GeminiImageProvider(apiKey, modelName);
}
