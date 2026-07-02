import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import {
  normalizeProductMatchScore,
  type ProductMatchMode,
  type ProductMatchScore,
} from "@/lib/productMatchScore";
import {
  scoreProductMatchWithVision,
  scoreProductPhotographyWithVision,
} from "@/lib/productMatchScore.server";
import type { ProductImage } from "@/lib/productMemory";
import {
  normalizeProductImage,
  normalizeProductImages,
} from "@/lib/productMemory";
import { NextResponse } from "next/server";

export type ScoreProductMatchRequest = {
  sourceImage: ProductImage;
  generatedImageSrc: string;
  preserveFeatures?: string[];
  openaiApiKey?: string;
  mode?: ProductMatchMode;
  referenceImages?: ProductImage[];
};

function resolveOpenAiKey(clientKey?: string): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as ScoreProductMatchRequest;
    const {
      sourceImage,
      generatedImageSrc,
      preserveFeatures,
      openaiApiKey,
      mode = "preservation",
      referenceImages,
    } = body;

    const normalizedSource = normalizeProductImage(sourceImage);
    if (!normalizedSource) {
      return NextResponse.json(
        { error: "A valid primary source image is required." },
        { status: 400 },
      );
    }

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        { error: "A generated image is required for product match scoring." },
        { status: 400 },
      );
    }

    const apiKey = resolveOpenAiKey(openaiApiKey);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "OpenAI API key is not configured. Add a key in Provider Settings or OPENAI_API_KEY in .env.local.",
          code: "NO_API_KEY",
        },
        { status: 503 },
      );
    }

    console.log("[score-product-match] scoring generation", {
      sourceImageId: normalizedSource.id,
      preserveFeatureCount: preserveFeatures?.length ?? 0,
      mode,
      referenceImageCount: referenceImages?.length ?? 0,
    });

    let productMatchScore: ProductMatchScore;

    if (mode === "photography") {
      const normalizedReferences = normalizeProductImages(
        referenceImages && referenceImages.length > 0
          ? referenceImages
          : [normalizedSource],
      );

      productMatchScore = await scoreProductPhotographyWithVision(
        apiKey,
        normalizedReferences,
        generatedImageSrc,
        { preserveFeatures },
      );
    } else {
      productMatchScore = await scoreProductMatchWithVision(
        apiKey,
        normalizedSource,
        generatedImageSrc,
        { preserveFeatures },
      );
    }

    console.log("[score-product-match] result", {
      overallScore: productMatchScore.overallScore,
      realismScore: productMatchScore.realismScore,
      issueCount: productMatchScore.issues.length,
    });

    return NextResponse.json({ productMatchScore });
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

export { normalizeProductMatchScore };
