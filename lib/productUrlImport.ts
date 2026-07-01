import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import type { AnalyzedProduct, AnalyzeProductResult } from "@/lib/productAnalysis";
import type { ProductImage } from "@/lib/productMemory";
import { ensureError, throwIfGenerationResponseNotOk } from "@/lib/ensureError";

export type ProductUrlImportResult = AnalyzeProductResult & {
  productImages: ProductImage[];
  analysisAvailable: boolean;
  analysisWarning?: string;
};

export function formatProductAnalysisWarning(error: unknown): string {
  const message = ensureError(error).message;
  const lower = message.toLowerCase();

  if (
    lower.includes("insufficient_quota") ||
    lower.includes("quota exceeded") ||
    lower.includes("exceeded your current quota")
  ) {
    return "⚠ Product analysis unavailable.\nOpenAI quota exceeded.";
  }

  if (lower.includes("no api key") || lower.includes("not configured")) {
    return "⚠ Product analysis unavailable.\nOpenAI API key is not configured.";
  }

  return `⚠ Product analysis unavailable.\n${message}`;
}

export async function importProductFromUrl(
  productUrl: string,
  openaiApiKey?: string,
  productId?: string,
): Promise<ProductUrlImportResult> {
  if (!productUrl.trim()) {
    throw new Error("A product URL is required for import.");
  }

  const response = await fetch("/api/analyze-product", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productUrl: productUrl.trim(),
      openaiApiKey: openaiApiKey?.trim() || undefined,
      productId: productId?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    product?: AnalyzedProduct;
    productImages?: ProductImage[];
    confidenceScore?: number;
    analysisDiagnostics?: ProductAnalysisDiagnostics;
    analysisAvailable?: boolean;
    analysisWarning?: string;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const productImages =
    data.productImages ?? data.product?.productImages ?? [];

  if (productImages.length === 0) {
    throw new Error(
      data.error ?? "Product import completed without any images.",
    );
  }

  if (!data.product) {
    throw new Error("Product import completed without product data.");
  }

  const analysisDiagnostics =
    data.analysisDiagnostics ?? data.product.analysisDiagnostics;

  return {
    product: {
      ...data.product,
      productImages,
      analysisDiagnostics,
    },
    productImages,
    confidenceScore:
      typeof data.confidenceScore === "number" ? data.confidenceScore : 0,
    analysisDiagnostics,
    analysisAvailable: data.analysisAvailable === true,
    analysisWarning: data.analysisWarning,
  };
}

/** @deprecated Use importProductFromUrl — kept for existing call sites. */
export async function analyzeProductFromUrlDecoupled(
  productUrl: string,
  openaiApiKey?: string,
  productId?: string,
): Promise<ProductUrlImportResult> {
  return importProductFromUrl(productUrl, openaiApiKey, productId);
}