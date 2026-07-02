import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { getSourceOfTruthImages } from "@/lib/productImageAssets";
import type { ProductImage } from "@/lib/productMemory";
import { normalizeProductImages } from "@/lib/productMemory";
import { analyzeProductImagesWithVision } from "@/lib/productVisionAnalysis";
import { NextResponse } from "next/server";

export type ReanalyzeProductRequest = {
  productUrl: string;
  productImages: ProductImage[];
  openaiApiKey?: string;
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
    const body = (await request.json()) as ReanalyzeProductRequest;
    const { productUrl, productImages, openaiApiKey } = body;

    if (!productUrl?.trim()) {
      return NextResponse.json(
        { error: "A product URL is required." },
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

    const normalizedImages = normalizeProductImages(productImages);
    const sourceImages = getSourceOfTruthImages(normalizedImages);

    if (sourceImages.length === 0) {
      throw new Error("Enable at least one product image before re-running analysis.");
    }

    console.log("[reanalyze-product] source-of-truth images", {
      count: sourceImages.length,
      roles: sourceImages.map((image) => ({
        id: image.id,
        role: image.role,
        isPrimary: image.isPrimary,
        score: image.score,
      })),
    });

    const analysis = await analyzeProductImagesWithVision(
      apiKey,
      normalizedImages,
      productUrl.trim(),
    );

    console.log("[analysis] vision complete", {
      confidence: analysis.confidenceScore,
      memory: !!analysis.productMemory,
      visualDna: !!analysis.productVisualDna,
    });

    const analyzedAt = new Date(analysis.productMemory.analyzedAt).toISOString();

    return NextResponse.json({
      product: {
        productDescription: analysis.productDescription,
        materials: analysis.materials,
        visualDetails: analysis.visualDetails,
        themes: analysis.themes,
        avoidKeywords: analysis.avoidKeywords,
        productImages: normalizedImages,
        productVisualDna: analysis.productVisualDna,
        productMemory: analysis.productMemory,
        lastAnalyzed: analyzedAt,
      },
      confidenceScore: analysis.confidenceScore,
    });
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
