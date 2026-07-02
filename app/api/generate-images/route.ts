import { requireApiAuth } from "@/lib/apiAuth.server";
import { createGeminiProvider } from "@/lib/providers/gemini";
import { createOpenAIProvider } from "@/lib/providers/openai";
import type { ProviderName } from "@/lib/providers/types";
import { summarizeImageSrc } from "@/lib/imageUrl";
import {
  DEFAULT_OPENAI_MODEL,
} from "@/lib/providerSettings";
import { OPENAI_IMAGE_LIMIT } from "@/lib/openaiImageLimit";
import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import { ensureError } from "@/lib/ensureError";
import {
  GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE,
  GEMINI_MODEL_REQUIRED_MESSAGE,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";
import {
  generationErrorResponseFromParsed,
  parseProviderError,
  ProviderGenerationError,
} from "@/lib/providerErrors";
import { compositeExactProduct } from "@/lib/productComposite";
import {
  normalizeProductImage,
  type ProductImage,
} from "@/lib/productMemory";
import { resolveProductReferenceDataUrls } from "@/lib/productReferenceImages";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { resolveCreativeReferenceDataUrls } from "@/lib/creativeReferenceImages";
import {
  logProviderOutput,
  logRequestedOutputQuality,
  readImageDimensions,
  upscaleToOutputQuality,
} from "@/lib/imageOutputResolution";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export type GenerateImagesRequest = {
  prompts: string[];
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
  provider: ProviderName;
  apiKey?: string;
  modelName?: string;
  exactProduct?: {
    cutoutPath: string;
  };
  productPhotography?: {
    referenceImages: ProductImage[];
  };
  creativeReferences?: CreativeReferenceImage[];
};

function resolveOpenAiKey(clientKey?: string): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

function resolveGeminiKey(clientKey?: string): string | null {
  const key = clientKey?.trim();
  return key || null;
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  let activeProvider: ProviderName = "openai";

  try {
    const body = (await request.json()) as GenerateImagesRequest;
    const {
      prompts,
      aspectRatio,
      outputQuality,
      provider,
      apiKey,
      modelName,
      exactProduct,
      productPhotography,
      creativeReferences,
    } = body;

    activeProvider = provider;

    if (provider !== "openai" && provider !== "gemini") {
      return NextResponse.json(
        { error: "Unsupported provider." },
        { status: 400 },
      );
    }

    if (!Array.isArray(prompts) || prompts.length === 0) {
      return NextResponse.json(
        { error: "At least one prompt is required." },
        { status: 400 },
      );
    }

    const resolvedKey =
      provider === "openai"
        ? resolveOpenAiKey(apiKey)
        : resolveGeminiKey(apiKey);

    if (provider === "gemini") {
      console.log("[gemini-key]", {
        browser: Boolean(apiKey?.trim()),
        server: Boolean(process.env.GEMINI_API_KEY?.trim()),
        resolved: Boolean(resolvedKey),
      });
    }

    if (!resolvedKey) {
      return NextResponse.json(
        {
          error:
            provider === "openai"
              ? "OpenAI API key is not configured. Add a key in Provider Settings or OPENAI_API_KEY in .env.local."
              : "Gemini API key is not configured. Add a key in Provider Settings.",
          code: "NO_API_KEY",
        },
        { status: 503 },
      );
    }

    const model =
      provider === "openai"
        ? modelName?.trim() || DEFAULT_OPENAI_MODEL
        : modelName?.trim() || "";

    if (provider === "gemini") {
      try {
        resolveGeminiImageModel(model);
      } catch (modelError) {
        const message = ensureError(modelError).message;
        return NextResponse.json(
          {
            error: message,
            code:
              message === GEMINI_MODEL_REQUIRED_MESSAGE
                ? "GEMINI_MODEL_REQUIRED"
                : message === GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE
                  ? "GEMINI_MODEL_NOT_IMAGE_CAPABLE"
                  : "GEMINI_MODEL_INVALID",
          },
          { status: 400 },
        );
      }
    }

    const limitedPrompts =
      provider === "openai"
        ? prompts.slice(0, OPENAI_IMAGE_LIMIT)
        : prompts;

    console.log("[generate-images] provider selected:", provider);
    console.log("[generate-images] API request started", {
      provider,
      model,
      promptCount: limitedPrompts.length,
      aspectRatio,
      outputQuality,
    });

    console.log("Provider:", provider);
    console.log("Model:", model);

    const generator =
      provider === "openai"
        ? createOpenAIProvider(resolvedKey, model)
        : createGeminiProvider(resolvedKey, model);

    let productReferenceImageDataUrls: string[] | undefined;
    let creativeReferenceImageDataUrls: string[] | undefined;

    if (productPhotography?.referenceImages?.length) {
      const normalizedReferences = productPhotography.referenceImages
        .map(normalizeProductImage)
        .filter((image): image is ProductImage => image !== null);

      const { getSourceOfTruthImages } = await import("@/lib/productImageAssets");
      const generationProductRefs =
        creativeReferences?.length && normalizedReferences.length > 2
          ? getSourceOfTruthImages(normalizedReferences).slice(0, 2)
          : normalizedReferences;

      productReferenceImageDataUrls =
        await resolveProductReferenceDataUrls(generationProductRefs);

      if (productReferenceImageDataUrls.length === 0) {
        return NextResponse.json(
          {
            error:
              "Product Photography requires at least one resolvable reference image.",
            code: "NO_REFERENCE_IMAGES",
          },
          { status: 400 },
        );
      }

      console.log("[generate-images] product photography references", {
        requested: normalizedReferences.length,
        sent: generationProductRefs.length,
        resolved: productReferenceImageDataUrls.length,
      });
    }

    if (creativeReferences?.length) {
      creativeReferenceImageDataUrls =
        await resolveCreativeReferenceDataUrls(creativeReferences);

      console.log("[generate-images] creative references", {
        requested: creativeReferences.length,
        resolved: creativeReferenceImageDataUrls.length,
      });
    }

    const results = await generator.generateImages({
      prompts: limitedPrompts,
      aspectRatio,
      outputQuality,
      productReferenceImageDataUrls,
      creativeReferenceImageDataUrls,
    });

    logRequestedOutputQuality({ outputQuality, provider });

    for (const [index, result] of results.entries()) {
      const dimensions = result.src
        ? await readImageDimensions(result.src)
        : null;
      logProviderOutput({ provider, index, dimensions });
    }

    if (exactProduct?.cutoutPath?.trim()) {
      for (const result of results) {
        if (!result.src) continue;
        try {
          result.src = await compositeExactProduct(
            result.src,
            exactProduct.cutoutPath.trim(),
          );
        } catch (compositeError) {
          console.error("[generate-images] exact product composite failed", {
            error: ensureError(compositeError).message,
            cutoutPath: exactProduct.cutoutPath,
          });
          throw compositeError;
        }
      }
    }

    for (const [index, result] of results.entries()) {
      if (!result.src) continue;
      result.src = await upscaleToOutputQuality({
        src: result.src,
        outputQuality,
        provider,
        index,
      });
    }

    console.log("[generate-images] API response received", {
      provider,
      resultCount: results.length,
    });

    results.forEach((result, index) => {
      console.log("[generate-images] saved generation object", {
        index,
        id: result.id,
        provider: result.provider,
        createdAt: result.createdAt,
        src: summarizeImageSrc(result.src),
      });
    });

    return NextResponse.json({
      results,
      limited:
        provider === "openai" && prompts.length > OPENAI_IMAGE_LIMIT,
      limit: provider === "openai" ? OPENAI_IMAGE_LIMIT : prompts.length,
    });
  } catch (error) {
    console.error("SERVER ERROR:", error);

    if (error instanceof ProviderGenerationError) {
      const payload = generationErrorResponseFromParsed(error.parsed);
      console.error("[generate-images] provider error", {
        provider: activeProvider,
        kind: error.parsed.kind,
        userMessage: error.parsed.userMessage,
        geminiDiagnostics: error.parsed.geminiDiagnostics,
      });

      return Response.json(
        {
          error: payload.error,
          code: payload.code,
          provider: payload.provider,
          galleryStatus: payload.galleryStatus,
          rawError: payload.rawError,
        },
        { status: payload.status },
      );
    }

    const err = ensureError(error);
    const parsed = parseProviderError(activeProvider, err.message);
    const payload = generationErrorResponseFromParsed(parsed);

    console.error("[generate-images] provider error", {
      provider: activeProvider,
      kind: parsed.kind,
      userMessage: parsed.userMessage,
    });

    return Response.json(
      {
        error: payload.error,
        code: payload.code,
        provider: payload.provider,
        galleryStatus: payload.galleryStatus,
        rawError: payload.rawError,
      },
      { status: payload.status },
    );
  }
}
