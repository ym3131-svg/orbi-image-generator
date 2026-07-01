import type { ProductRules } from "@/lib/promptGenerator";
import {
  productNeedsImageAnalysis,
  type ProductImage,
  type ProductMemory,
} from "@/lib/productMemory";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";
import {
  importProductFromUrl,
  type ProductUrlImportResult,
} from "@/lib/productUrlImport";

export type ProductSourceMode = "manual" | "analyzed";

export type ProductAnalysisStatus =
  | "idle"
  | "analyzing"
  | "complete"
  | "failed";

export type ProductAnalysis = {
  sourceMode: ProductSourceMode;
  status: ProductAnalysisStatus;
  lastAnalyzedAt: number | null;
  confidenceScore: number | null;
};

export type AnalyzedProduct = ProductRules & {
  name: string;
  productImages?: ProductImage[];
  productVisualDna?: ProductVisualDna;
  productMemory?: ProductMemory;
  lastAnalyzed?: string;
  analysisDiagnostics?: ProductAnalysisDiagnostics;
};

export type AnalyzeProductResult = {
  product: AnalyzedProduct;
  confidenceScore: number;
  analysisDiagnostics?: ProductAnalysisDiagnostics;
  analysisAvailable?: boolean;
  analysisWarning?: string;
};

export const EMPTY_PRODUCT_ANALYSIS: ProductAnalysis = {
  sourceMode: "manual",
  status: "idle",
  lastAnalyzedAt: null,
  confidenceScore: null,
};

export function createManualProductAnalysis(): ProductAnalysis {
  return { ...EMPTY_PRODUCT_ANALYSIS };
}

export function createAnalyzedProductAnalysis(
  confidenceScore: number,
  analyzedAt = Date.now(),
): ProductAnalysis {
  return {
    sourceMode: "analyzed",
    status: "complete",
    lastAnalyzedAt: analyzedAt,
    confidenceScore,
  };
}

export const PRODUCT_ADVANCED_FIELDS: {
  key: keyof ProductRules | "name";
  label: string;
  placeholder: string;
  multiline?: boolean;
  hint?: string;
}[] = [
  {
    key: "name",
    label: "Product Name",
    placeholder: "Product name",
  },
  {
    key: "productDescription",
    label: "Description",
    placeholder: "What is this product and what makes it distinctive?",
    multiline: true,
  },
  {
    key: "materials",
    label: "Materials",
    placeholder: "sterling silver, silk cord, natural stone",
    hint: "Comma-separated materials specific to this product.",
  },
  {
    key: "visualDetails",
    label: "Visual Details",
    placeholder: "curved silhouette, matte finish, compact scale",
    hint: "Specific shapes, finishes, or details the AI must preserve.",
  },
  {
    key: "themes",
    label: "Themes",
    placeholder: "movement, ritual, intimacy, craft",
    hint: "Comma-separated themes or concepts tied to this product.",
  },
  {
    key: "avoidKeywords",
    label: "Avoid Rules",
    placeholder: "gold plating, oversized scale, harsh reflections",
    hint: "Comma-separated elements to exclude for this product only.",
  },
];

const PRODUCT_LIBRARY: AnalyzedProduct[] = [
  {
    name: "Signature Pendant",
    productDescription:
      "A sculptural pendant with fluid organic lines and a quiet, wearable presence.",
    materials: "oxidized sterling silver, silk cord",
    visualDetails: "organic curved silhouette, matte oxidized finish, compact scale",
    themes: "movement, water, stillness, craft",
    avoidKeywords: "sharp geometric angles, gold plating, gemstone accents",
  },
  {
    name: "Ceramic Vessel",
    productDescription:
      "Hand-thrown stoneware vessel with an earthy glaze and tactile handmade character.",
    materials: "stoneware clay, matte glaze",
    visualDetails: "rounded form, visible throwing lines, soft rim profile",
    themes: "earth, ritual, domestic warmth, slow craft",
    avoidKeywords: "plastic look, glossy resin, machine-perfect symmetry",
  },
  {
    name: "Studio Candle",
    productDescription:
      "Minimal scented candle in a reusable glass vessel with a refined label system.",
    materials: "soy wax, glass vessel, cotton wick",
    visualDetails: "clean cylindrical form, subtle label, soft wax surface",
    themes: "calm, evening ritual, home atmosphere, scent memory",
    avoidKeywords: "melting wax mess, cluttered props, neon packaging",
  },
  {
    name: "Leather Carry Tote",
    productDescription:
      "Structured everyday tote with vegetable-tanned leather and understated hardware.",
    materials: "vegetable-tanned leather, brushed brass",
    visualDetails: "structured body, minimal stitching, soft patina potential",
    themes: "utility, travel, everyday luxury, longevity",
    avoidKeywords: "synthetic shine, oversized logos, busy patterning",
  },
];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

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

function buildSimulatedProduct(url: string): AnalyzedProduct {
  const seed = hashString(url.trim());
  const base = PRODUCT_LIBRARY[seed % PRODUCT_LIBRARY.length];
  const label = titleFromUrl(url);

  return {
    name: label !== "Product" ? label : base.name,
    productDescription: `${base.productDescription} Inspired by the product page at ${url.trim()}.`,
    materials: base.materials,
    visualDetails: base.visualDetails,
    themes: base.themes,
    avoidKeywords: base.avoidKeywords,
  };
}

function buildConfidenceScore(url: string): number {
  const seed = hashString(url);
  return 78 + (seed % 18);
}

export async function reanalyzeProductVision(
  productUrl: string,
  productImages: ProductImage[],
  openaiApiKey?: string,
): Promise<AnalyzeProductResult> {
  if (!productUrl.trim()) {
    throw new Error("A product URL is required for analysis.");
  }

  const response = await fetch("/api/reanalyze-product", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productUrl: productUrl.trim(),
      productImages,
      openaiApiKey: openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    product?: AnalyzedProduct;
    confidenceScore?: number;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  if (!data.product) {
    throw new Error("Product re-analysis completed without product data.");
  }

  return {
    product: data.product,
    confidenceScore:
      typeof data.confidenceScore === "number" ? data.confidenceScore : 80,
  };
}

export function mergeAnalyzedProductFields<
  T extends AnalyzedProduct & Record<string, unknown>,
>(existing: T, analyzed: Partial<AnalyzedProduct>): T {
  return {
    ...existing,
    ...analyzed,
    name: analyzed.name?.trim() || existing.name,
    productDescription:
      analyzed.productDescription ?? existing.productDescription,
    materials: analyzed.materials ?? existing.materials,
    visualDetails: analyzed.visualDetails ?? existing.visualDetails,
    themes: analyzed.themes ?? existing.themes,
    avoidKeywords: analyzed.avoidKeywords ?? existing.avoidKeywords,
    productImages:
      analyzed.productImages !== undefined
        ? analyzed.productImages
        : existing.productImages,
    productVisualDna: analyzed.productVisualDna ?? existing.productVisualDna,
    productMemory: analyzed.productMemory ?? existing.productMemory,
    lastAnalyzed: analyzed.lastAnalyzed ?? existing.lastAnalyzed,
    analysisDiagnostics:
      analyzed.analysisDiagnostics ?? existing.analysisDiagnostics,
  };
}

export type AnalysisTargetCandidate = {
  id: string;
  productUrl: string;
};

export type ResolveAnalysisTargetInput = {
  explicitProductId?: string;
  formProductId?: string;
  activeProductId?: string;
  productUrl?: string;
};

function normalizeProductUrl(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, "");
}

function findProductById<T extends AnalysisTargetCandidate>(
  products: T[],
  productId?: string,
): T | null {
  if (!productId?.trim()) return null;
  return products.find((product) => product.id === productId.trim()) ?? null;
}

export function resolveAnalysisTargetProduct<T extends AnalysisTargetCandidate>(
  products: T[],
  input: ResolveAnalysisTargetInput,
): T | null {
  const byExplicit = findProductById(products, input.explicitProductId);
  if (byExplicit) return byExplicit;

  const byForm = findProductById(products, input.formProductId);
  if (byForm) return byForm;

  const byActive = findProductById(products, input.activeProductId);
  if (byActive) return byActive;

  const normalizedUrl = normalizeProductUrl(input.productUrl ?? "");
  if (!normalizedUrl) return null;

  return (
    products.find(
      (product) => normalizeProductUrl(product.productUrl) === normalizedUrl,
    ) ?? null
  );
}

export async function analyzeProductFromUrl(
  productUrl: string,
  openaiApiKey?: string,
  productId?: string,
): Promise<AnalyzeProductResult> {
  const imported = await importProductFromUrl(
    productUrl,
    openaiApiKey,
    productId,
  );
  return toAnalyzeProductResult(imported);
}

export function toAnalyzeProductResult(
  imported: ProductUrlImportResult,
): AnalyzeProductResult {
  return {
    product: imported.product,
    confidenceScore: imported.confidenceScore,
    analysisDiagnostics: imported.analysisDiagnostics,
    analysisAvailable: imported.analysisAvailable,
    analysisWarning: imported.analysisWarning,
  };
}

export async function simulateProductAnalysis(
  productUrl: string,
): Promise<AnalyzeProductResult> {
  await new Promise((resolve) => setTimeout(resolve, 1400));

  if (!productUrl.trim()) {
    throw new Error("A product URL is required for analysis.");
  }

  const product = buildSimulatedProduct(productUrl.trim());

  return {
    product,
    confidenceScore: buildConfidenceScore(productUrl.trim()),
    analysisAvailable: true,
  };
}

export function hasProductAttributes(
  product: ProductRules & {
    name?: string;
    productVisualDna?: ProductVisualDna;
  },
): boolean {
  const visualDna = product.productVisualDna;

  return Boolean(
    product.name?.trim() ||
      product.productDescription.trim() ||
      product.materials.trim() ||
      product.visualDetails.trim() ||
      product.themes.trim() ||
      product.avoidKeywords.trim() ||
      visualDna?.silhouette.trim() ||
      visualDna?.proportions.trim() ||
      visualDna?.construction.trim() ||
      visualDna?.materials.trim() ||
      visualDna?.colors.trim() ||
      visualDna?.distinguishingFeatures.trim(),
  );
}

export function productAnalysisSummary(
  analysis: ProductAnalysis,
  product: ProductRules & {
    name?: string;
    productImages?: ProductImage[];
    productVisualDna?: ProductVisualDna;
    productMemory?: ProductMemory;
  },
): string {
  if (productNeedsImageAnalysis(product)) {
    return "Step required — add product images to continue";
  }

  if (analysis.status === "analyzing") {
    return "Analyzing product gallery images…";
  }

  if (analysis.status === "complete") {
    if (product.productMemory?.analyzedAt) {
      return "✓ Product Memory created";
    }
    return product.productVisualDna?.analyzedAt
      ? "✓ Product Visual DNA analyzed"
      : "✓ Product analyzed";
  }

  if (analysis.status === "failed") {
    return "Analysis failed — try again or enter details manually";
  }

  if (hasProductAttributes({ ...product, name: product.name })) {
    return analysis.sourceMode === "analyzed"
      ? "✓ Product analyzed"
      : "Manual product details";
  }

  return "Paste a URL and analyze to create this product";
}

export function formatProductAnalysisDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
