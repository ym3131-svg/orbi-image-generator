import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import {
  isDisplayableImageSrc,
  normalizeDisplayImageSrc,
  summarizeImageSrc,
} from "@/lib/imageUrl";
import { dataUrlToBuffer } from "@/lib/dataUrl";
import {
  createImageResult,
  type GenerateImagesInput,
  type ImageProvider,
  type ImageResult,
} from "@/lib/providers/types";
import { DEFAULT_OPENAI_MODEL } from "@/lib/providerSettings";
import { PRODUCT_SURFACE_LOCK_SUMMARY } from "@/lib/productSurfaceLock";
import { countReferenceImages } from "@/lib/providers/referenceImages";

export function isGptImageModel(modelName: string): boolean {
  return modelName.trim().toLowerCase().startsWith("gpt-image");
}

function mapDalleSize(aspectRatio: AspectRatio): string {
  switch (aspectRatio) {
    case "16:9":
      return "1792x1024";
    case "9:16":
    case "4:5":
      return "1024x1792";
    case "1:1":
    default:
      return "1024x1024";
  }
}

function mapGptImageSize(aspectRatio: AspectRatio): string {
  switch (aspectRatio) {
    case "16:9":
      return "1536x1024";
    case "9:16":
    case "4:5":
      return "1024x1536";
    case "1:1":
    default:
      return "1024x1024";
  }
}

function mapDalleQuality(outputQuality: OutputQuality): "standard" | "hd" {
  return outputQuality === "4k" ? "hd" : "standard";
}

function mapGptImageQuality(
  outputQuality: OutputQuality,
): "low" | "medium" | "high" {
  return outputQuality === "4k" ? "high" : "medium";
}

type OpenAiImageResponse = {
  data?: Array<{ url?: string; b64_json?: string }>;
  error?: { message?: string };
};

function extractOpenAiImageSrc(payload: OpenAiImageResponse): string {
  const image = payload.data?.[0];
  if (!image) return "";

  if (image.b64_json?.trim()) {
    return normalizeDisplayImageSrc(`data:image/png;base64,${image.b64_json}`);
  }

  if (image.url?.trim()) {
    return normalizeDisplayImageSrc(image.url);
  }

  return "";
}

function buildOpenAiRequestBody(
  modelName: string,
  prompt: string,
  aspectRatio: AspectRatio,
  outputQuality: OutputQuality,
): Record<string, unknown> {
  const useGptImage = isGptImageModel(modelName);

  const body: Record<string, unknown> = {
    model: modelName,
    prompt,
    n: 1,
    size: useGptImage
      ? mapGptImageSize(aspectRatio)
      : mapDalleSize(aspectRatio),
  };

  if (useGptImage) {
    body.quality = mapGptImageQuality(outputQuality);
    body.output_format = "png";
  } else {
    body.quality = mapDalleQuality(outputQuality);
  }

  return body;
}

function buildOpenAiEditFormData(
  modelName: string,
  prompt: string,
  aspectRatio: AspectRatio,
  outputQuality: OutputQuality,
  productReferenceImageDataUrls: string[],
  creativeReferenceImageDataUrls: string[],
): FormData {
  const formData = new FormData();
  formData.append("model", modelName);
  formData.append(
    "prompt",
    productReferenceImageDataUrls.length > 0
      ? `${PRODUCT_SURFACE_LOCK_SUMMARY}\n\n${prompt}`
      : prompt,
  );
  formData.append("n", "1");
  formData.append("size", mapGptImageSize(aspectRatio));
  formData.append("quality", mapGptImageQuality(outputQuality));
  formData.append("output_format", "png");
  formData.append("input_fidelity", "high");

  productReferenceImageDataUrls.forEach((dataUrl, index) => {
    const parsed = dataUrlToBuffer(dataUrl);
    if (!parsed) return;

    const blob = new Blob([new Uint8Array(parsed.buffer)], {
      type: parsed.mimeType,
    });
    formData.append(
      "image[]",
      blob,
      `what-product-${index + 1}.${parsed.extension}`,
    );
  });

  creativeReferenceImageDataUrls.forEach((dataUrl, index) => {
    const parsed = dataUrlToBuffer(dataUrl);
    if (!parsed) return;

    const blob = new Blob([new Uint8Array(parsed.buffer)], {
      type: parsed.mimeType,
    });
    formData.append(
      "image[]",
      blob,
      `how-creative-${index + 1}.${parsed.extension}`,
    );
  });

  return formData;
}

export class OpenAIImageProvider implements ImageProvider {
  readonly name = "openai" as const;

  constructor(
    private readonly apiKey: string,
    private readonly modelName = DEFAULT_OPENAI_MODEL,
  ) {}

  private async generateSingleImage(
    prompt: string,
    input: GenerateImagesInput,
    modelName: string,
  ): Promise<string> {
    const productRefs = input.productReferenceImageDataUrls?.filter(Boolean) ?? [];
    const creativeRefs =
      input.creativeReferenceImageDataUrls?.filter(Boolean) ?? [];
    const legacyRefs =
      productRefs.length === 0 &&
      creativeRefs.length === 0 &&
      input.referenceImageDataUrls?.length
        ? input.referenceImageDataUrls.filter(Boolean)
        : [];
    const referenceCounts = countReferenceImages(input);
    const useReferenceEdits =
      (productRefs.length > 0 ||
        creativeRefs.length > 0 ||
        legacyRefs.length > 0) &&
      isGptImageModel(modelName);

    if (
      (productRefs.length > 0 || creativeRefs.length > 0 || legacyRefs.length > 0) &&
      !isGptImageModel(modelName)
    ) {
      console.warn(
        "[openai] reference images require a gpt-image model; falling back to text-only generation",
      );
    }

    if (useReferenceEdits) {
      const formData = buildOpenAiEditFormData(
        modelName,
        prompt,
        input.aspectRatio,
        input.outputQuality,
        productRefs,
        creativeRefs.length > 0 ? creativeRefs : legacyRefs,
      );

      console.log("[openai] API request started (edits)", {
        model: modelName,
        promptPreview: prompt.slice(0, 80),
        size: mapGptImageSize(input.aspectRatio),
        quality: mapGptImageQuality(input.outputQuality),
        referenceCount:
          productRefs.length +
          (creativeRefs.length > 0 ? creativeRefs.length : legacyRefs.length),
        productReferenceCount: referenceCounts.product,
        creativeReferenceCount: referenceCounts.creative,
      });

      const response = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: formData,
      });

      const payload = (await response.json()) as OpenAiImageResponse;

      console.log("[openai] API response received (edits)", {
        ok: response.ok,
        status: response.status,
        dataCount: payload.data?.length ?? 0,
      });

      if (!response.ok) {
        throw new Error(
          payload.error?.message ??
            `OpenAI image edit failed (${response.status})`,
        );
      }

      const src = extractOpenAiImageSrc(payload);
      console.log("[openai] extracted src", summarizeImageSrc(src));
      return src;
    }

    const requestBody = buildOpenAiRequestBody(
      modelName,
      prompt,
      input.aspectRatio,
      input.outputQuality,
    );

    console.log("[openai] API request started", {
      model: modelName,
      promptPreview: prompt.slice(0, 80),
      size: requestBody.size,
      quality: requestBody.quality,
    });

    const response = await fetch(
      "https://api.openai.com/v1/images/generations",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      },
    );

    const payload = (await response.json()) as OpenAiImageResponse;

    console.log("[openai] API response received", {
      ok: response.ok,
      status: response.status,
      dataCount: payload.data?.length ?? 0,
    });

    if (!response.ok) {
      throw new Error(
        payload.error?.message ??
          `OpenAI image generation failed (${response.status})`,
      );
    }

    const src = extractOpenAiImageSrc(payload);
    console.log("[openai] extracted src", summarizeImageSrc(src));
    return src;
  }

  async generateImages(input: GenerateImagesInput): Promise<ImageResult[]> {
    const modelName = this.modelName.trim() || DEFAULT_OPENAI_MODEL;
    const results: ImageResult[] = [];

    console.log("[openai] using model", {
      model: modelName,
      family: isGptImageModel(modelName) ? "gpt-image" : "dall-e",
      ...countReferenceImages(input),
    });

    for (const prompt of input.prompts) {
      const src = await this.generateSingleImage(prompt, input, modelName);

      if (!isDisplayableImageSrc(src)) {
        throw new Error("OpenAI returned no image data.");
      }

      results.push(createImageResult(this.name, prompt, src));
    }

    return results;
  }
}

export function createOpenAIProvider(
  apiKey: string,
  modelName?: string,
): OpenAIImageProvider {
  return new OpenAIImageProvider(apiKey, modelName);
}
