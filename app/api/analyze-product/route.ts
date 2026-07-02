import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import {
  acquireProductImagesFromUrl,
  buildImportAnalysisDiagnostics,
  buildImportedProductWithoutAnalysis,
  tryAnalyzeImportedProduct,
} from "@/lib/productUrlImport.server";
import { NextResponse } from "next/server";

export type AnalyzeProductRequest = {
  productUrl: string;
  productId?: string;
  openaiApiKey?: string;
};

export const runtime = "nodejs";

function resolveOpenAiKey(clientKey?: string): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as AnalyzeProductRequest;
    const { productUrl, productId, openaiApiKey } = body;

    if (!productUrl?.trim()) {
      return NextResponse.json(
        { error: "A product URL is required for import." },
        { status: 400 },
      );
    }

    console.log("[import] starting", {
      productUrl: productUrl.trim(),
      productId,
    });

    const acquired = await acquireProductImagesFromUrl({
      productUrl: productUrl.trim(),
      productId: productId?.trim(),
    });

    const baseProduct = buildImportedProductWithoutAnalysis({
      productUrl: acquired.productUrl,
      productImages: acquired.productImages,
      scraped: acquired.scraped,
    });

    const analysisResult = await tryAnalyzeImportedProduct({
      apiKey: resolveOpenAiKey(openaiApiKey),
      productImages: acquired.productImages,
      productUrl: acquired.productUrl,
      baseProduct,
      scraped: acquired.scraped,
    });

    const analysisDiagnostics = buildImportAnalysisDiagnostics({
      scraped: acquired.scraped,
      rankedImageCount: acquired.rankedImageUrls.length,
      downloadedImageCount: acquired.productImages.length,
    });

    return NextResponse.json({
      product: {
        ...analysisResult.product,
        productImages: acquired.productImages,
        analysisDiagnostics,
      },
      productImages: acquired.productImages,
      confidenceScore: analysisResult.confidenceScore,
      analysisDiagnostics,
      analysisAvailable: analysisResult.analysisAvailable,
      analysisWarning: analysisResult.analysisWarning,
    });
  } catch (error) {
    console.error("[import] failed", ensureError(error).message);

    return Response.json(
      {
        error: ensureError(error).message,
      },
      { status: 500 },
    );
  }
}
