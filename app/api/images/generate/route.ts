import { requireApiAuth } from "@/lib/apiAuth.server";
import {
  generateImagesWithModel,
  getMissingProviderKeys,
  type ModelChoice,
} from "@/lib/providers";
import {
  GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE,
  GEMINI_MODEL_REQUIRED_MESSAGE,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";
import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import { ensureError } from "@/lib/ensureError";
import {
  logProviderOutput,
  logRequestedOutputQuality,
  readImageDimensions,
  upscaleToOutputQuality,
} from "@/lib/imageOutputResolution";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export type GenerateImagesRequest = {
  model: ModelChoice;
  prompts: string[];
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
  openaiApiKey?: string;
  geminiApiKey?: string;
  geminiModelName?: string;
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as GenerateImagesRequest;
    const {
      model,
      prompts,
      aspectRatio,
      outputQuality,
      openaiApiKey,
      geminiApiKey,
      geminiModelName,
    } = body;

    if (!Array.isArray(prompts) || prompts.length === 0) {
      return NextResponse.json(
        { error: "At least one prompt is required." },
        { status: 400 },
      );
    }

    const credentials = { openaiApiKey, geminiApiKey, geminiModelName };
    const missing = getMissingProviderKeys(model, credentials);

    if (missing.length > 0) {
      return NextResponse.json(
        {
          error: `Missing API keys for: ${missing.join(", ")}`,
          missingProviders: missing,
        },
        { status: 400 },
      );
    }

    if (model === "gemini" || model === "both") {
      try {
        resolveGeminiImageModel(geminiModelName);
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

    const results = await generateImagesWithModel(
      model,
      { prompts, aspectRatio, outputQuality },
      credentials,
    );

    logRequestedOutputQuality({ outputQuality, provider: model });

    for (const [index, result] of results.entries()) {
      const dimensions = result.src
        ? await readImageDimensions(result.src)
        : null;
      logProviderOutput({
        provider: result.provider,
        index,
        dimensions,
      });
    }

    for (const [index, result] of results.entries()) {
      if (!result.src) continue;
      result.src = await upscaleToOutputQuality({
        src: result.src,
        outputQuality,
        provider: result.provider,
        index,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("SERVER ERROR:", error);

    const err = ensureError(error);

    return Response.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}
