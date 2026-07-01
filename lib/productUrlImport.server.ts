import { buildProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import type { AnalyzedProduct } from "@/lib/productAnalysis";
import { finalizeProductImages } from "@/lib/productImageAssets";
import { downloadProductImages } from "@/lib/productImageStorage";
import { rankProductImages } from "@/lib/productImageRanking";
import { NO_GALLERY_IMAGES_MESSAGE, productSlugFromUrl } from "@/lib/productMemory";
import type { ProductImage } from "@/lib/productMemory";
import { scrapeProduct, type ScrapedProduct } from "@/lib/productScraper";
import {
  analyzeProductImagesWithVision,
  type ProductVisionAnalysisResult,
} from "@/lib/productVisionAnalysis";
import { EMPTY_PRODUCT_MEMORY } from "@/lib/productMemory";
import { EMPTY_PRODUCT_VISUAL_DNA } from "@/lib/productVisualDna";
import { ensureError } from "@/lib/ensureError";
import { formatProductAnalysisWarning } from "@/lib/productUrlImport";

function titleFromUrl(url: string): string {
  try {
    const pathname = new URL(url.trim()).pathname;
    const slug =
      pathname
        .split("/")
        .filter(Boolean)
        .pop()
        ?.replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase()) ?? "Product";
    return slug.length > 2 ? slug : "Product";
  } catch {
    return "Product";
  }
}

export type AcquiredProductImages = {
  productUrl: string;
  productSlug: string;
  scraped: ScrapedProduct;
  rankedImageUrls: string[];
  productImages: ProductImage[];
};

export async function acquireProductImagesFromUrl(input: {
  productUrl: string;
  productId?: string;
}): Promise<AcquiredProductImages> {
  const productUrl = input.productUrl.trim();
  const scraped = await scrapeProduct(productUrl);

  console.log("[import] page fetched", productUrl);
  console.log("[import] images extracted", scraped.images.length);

  if (scraped.images.length === 0) {
    throw new Error(NO_GALLERY_IMAGES_MESSAGE);
  }

  const rankedImages = rankProductImages(scraped.images);
  const productSlug = productSlugFromUrl(
    productUrl,
    input.productId?.trim() || "product",
  );

  const productImages = finalizeProductImages(
    await downloadProductImages(productSlug, rankedImages),
  );

  console.log("[import] images downloaded", productImages.length);

  if (productImages.length === 0) {
    throw new Error("Could not download any product gallery images.");
  }

  return {
    productUrl,
    productSlug,
    scraped,
    rankedImageUrls: rankedImages.map((image) => image.url),
    productImages,
  };
}

export function buildImportedProductWithoutAnalysis(input: {
  productUrl: string;
  productImages: ProductImage[];
  scraped: ScrapedProduct;
}): AnalyzedProduct {
  const name =
    input.scraped.title.trim() || titleFromUrl(input.productUrl);

  return {
    name,
    productDescription: input.scraped.description.trim(),
    materials: "",
    visualDetails: "",
    themes: "",
    avoidKeywords: "",
    productImages: input.productImages,
    productVisualDna: { ...EMPTY_PRODUCT_VISUAL_DNA },
    productMemory: { ...EMPTY_PRODUCT_MEMORY },
  };
}

export function mergeVisionAnalysisIntoProduct(input: {
  base: AnalyzedProduct;
  analysis: ProductVisionAnalysisResult;
  scraped: ScrapedProduct;
}): AnalyzedProduct {
  const analyzedAt = input.analysis.productMemory?.analyzedAt
    ? new Date(input.analysis.productMemory.analyzedAt).toISOString()
    : undefined;

  return {
    ...input.base,
    name: input.analysis.suggestedName || input.base.name || input.scraped.title,
    productDescription:
      input.analysis.productDescription || input.base.productDescription,
    materials: input.analysis.materials,
    visualDetails: input.analysis.visualDetails,
    themes: input.analysis.themes,
    avoidKeywords: input.analysis.avoidKeywords,
    productVisualDna: input.analysis.productVisualDna,
    productMemory: input.analysis.productMemory,
    lastAnalyzed: analyzedAt,
  };
}

export async function tryAnalyzeImportedProduct(input: {
  apiKey?: string | null;
  productImages: ProductImage[];
  productUrl: string;
  baseProduct: AnalyzedProduct;
  scraped: ScrapedProduct;
}): Promise<{
  product: AnalyzedProduct;
  confidenceScore?: number;
  analysisAvailable: boolean;
  analysisWarning?: string;
}> {
  if (!input.apiKey?.trim()) {
    console.log("[import] skipping AI analysis — no OpenAI API key");
    return {
      product: input.baseProduct,
      analysisAvailable: false,
      analysisWarning: formatProductAnalysisWarning(
        new Error("OpenAI API key is not configured."),
      ),
    };
  }

  try {
    const analysis = await analyzeProductImagesWithVision(
      input.apiKey.trim(),
      input.productImages,
      input.productUrl,
    );

    if (!analysis.productMemory || !analysis.productVisualDna) {
      throw new Error("Vision analysis did not return complete product memory.");
    }

    return {
      product: mergeVisionAnalysisIntoProduct({
        base: input.baseProduct,
        analysis,
        scraped: input.scraped,
      }),
      confidenceScore: analysis.confidenceScore,
      analysisAvailable: true,
    };
  } catch (error) {
    console.log("[import] AI analysis failed", ensureError(error).message);
    console.log("[import] continuing without analysis");
    return {
      product: input.baseProduct,
      analysisAvailable: false,
      analysisWarning: formatProductAnalysisWarning(error),
    };
  }
}

export function buildImportAnalysisDiagnostics(input: {
  scraped: ScrapedProduct;
  rankedImageCount: number;
  downloadedImageCount: number;
}) {
  return buildProductAnalysisDiagnostics({
    scrapedImageCount: input.scraped.images.length,
    rankedImageCount: input.rankedImageCount,
    downloadedImageCount: input.downloadedImageCount,
    extraction: input.scraped.extractionDiagnostics,
  });
}
