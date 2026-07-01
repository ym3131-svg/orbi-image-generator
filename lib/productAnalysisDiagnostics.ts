import type { ProductImageExtractionDiagnostics } from "@/lib/productImageExtraction";
import { formatExtractionRejectionSummary } from "@/lib/productImageExtraction";

export type ProductAnalysisDiagnostics = {
  scrapedImageCount: number;
  rankedImageCount: number;
  downloadedImageCount: number;
  capturedAt: number;
  extraction?: ProductImageExtractionDiagnostics;
};

export const EMPTY_PRODUCT_ANALYSIS_DIAGNOSTICS: ProductAnalysisDiagnostics = {
  scrapedImageCount: 0,
  rankedImageCount: 0,
  downloadedImageCount: 0,
  capturedAt: 0,
};

function normalizeRawSources(value: unknown) {
  if (!value || typeof value !== "object") {
    return {
      shopifyJson: 0,
      shopifyJs: 0,
      jsonLd: 0,
      productMedia: 0,
      gallery: 0,
      htmlImages: 0,
    };
  }

  const record = value as Record<string, unknown>;
  return {
    shopifyJson: Math.max(0, Math.round(Number(record.shopifyJson ?? 0))),
    shopifyJs: Math.max(0, Math.round(Number(record.shopifyJs ?? 0))),
    jsonLd: Math.max(0, Math.round(Number(record.jsonLd ?? 0))),
    productMedia: Math.max(0, Math.round(Number(record.productMedia ?? 0))),
    gallery: Math.max(0, Math.round(Number(record.gallery ?? 0))),
    htmlImages: Math.max(0, Math.round(Number(record.htmlImages ?? 0))),
  };
}

function normalizeSourceCounts(value: unknown) {
  if (!value || typeof value !== "object") {
    return {
      "shopify-json": 0,
      "shopify-js": 0,
      "json-ld": 0,
      gallery: 0,
      html: 0,
    };
  }

  const record = value as Record<string, unknown>;
  return {
    "shopify-json": Math.max(
      0,
      Math.round(Number(record["shopify-json"] ?? 0)),
    ),
    "shopify-js": Math.max(0, Math.round(Number(record["shopify-js"] ?? 0))),
    "json-ld": Math.max(0, Math.round(Number(record["json-ld"] ?? 0))),
    gallery: Math.max(0, Math.round(Number(record.gallery ?? 0))),
    html: Math.max(0, Math.round(Number(record.html ?? 0))),
  };
}

function normalizeShopifyJsProbe(value: unknown) {
  if (!value || typeof value !== "object") return undefined;

  const record = value as Record<string, unknown>;
  return {
    attempted: record.attempted === true,
    ok: record.ok === true,
    url: typeof record.url === "string" ? record.url : null,
    imagesFound: Math.max(0, Math.round(Number(record.imagesFound ?? 0))),
    mediaFound: Math.max(0, Math.round(Number(record.mediaFound ?? 0))),
    hasFeaturedImage: record.hasFeaturedImage === true,
  };
}

export function normalizeProductAnalysisDiagnostics(
  value: unknown,
): ProductAnalysisDiagnostics | undefined {
  if (!value || typeof value !== "object") return undefined;

  const record = value as Partial<ProductAnalysisDiagnostics>;
  if (
    typeof record.scrapedImageCount !== "number" &&
    typeof record.rankedImageCount !== "number" &&
    typeof record.downloadedImageCount !== "number"
  ) {
    return undefined;
  }

  const extraction = normalizeExtractionDiagnostics(record.extraction);

  return {
    scrapedImageCount: Math.max(
      0,
      Math.round(record.scrapedImageCount ?? 0),
    ),
    rankedImageCount: Math.max(0, Math.round(record.rankedImageCount ?? 0)),
    downloadedImageCount: Math.max(
      0,
      Math.round(record.downloadedImageCount ?? 0),
    ),
    capturedAt:
      typeof record.capturedAt === "number"
        ? record.capturedAt
        : Date.now(),
    extraction,
  };
}

function normalizeExtractionDiagnostics(
  value: unknown,
): ProductImageExtractionDiagnostics | undefined {
  if (!value || typeof value !== "object") return undefined;

  const record = value as Partial<ProductImageExtractionDiagnostics>;
  if (
    typeof record.acceptedCount !== "number" &&
    typeof record.rejectedCount !== "number"
  ) {
    return undefined;
  }

  const rejectionReasons =
    record.rejectionReasons && typeof record.rejectionReasons === "object"
      ? Object.fromEntries(
          Object.entries(record.rejectionReasons).filter(
            (entry): entry is [string, number] =>
              typeof entry[0] === "string" && typeof entry[1] === "number",
          ),
        )
      : {};

  const candidates = Array.isArray(record.candidates)
    ? record.candidates.filter(
        (item): item is NonNullable<typeof item> =>
          !!item &&
          typeof item === "object" &&
          typeof (item as { url?: string }).url === "string",
      )
    : [];

  return {
    acceptedCount: Math.max(0, Math.round(record.acceptedCount ?? 0)),
    rejectedCount: Math.max(0, Math.round(record.rejectedCount ?? 0)),
    candidateCount: Math.max(0, Math.round(record.candidateCount ?? 0)),
    preDedupeCandidateCount: Math.max(
      0,
      Math.round(record.preDedupeCandidateCount ?? 0),
    ),
    shopifyJsAcceptedCount: Math.max(
      0,
      Math.round(record.shopifyJsAcceptedCount ?? 0),
    ),
    rejectionReasons,
    candidates: candidates.map((item) => ({
      url: String(item.url),
      source: typeof item.source === "string" ? item.source : "",
      imageReason:
        typeof item.imageReason === "string" ? item.imageReason : "product-gallery",
      accepted: item.accepted === true,
      rejectionReason:
        typeof item.rejectionReason === "string" ? item.rejectionReason : null,
    })),
    rawSources: normalizeRawSources(record.rawSources),
    sourceCounts: normalizeSourceCounts(record.sourceCounts),
    shopifyJsProbe: normalizeShopifyJsProbe(record.shopifyJsProbe),
  };
}

export function buildProductAnalysisDiagnostics(input: {
  scrapedImageCount: number;
  rankedImageCount: number;
  downloadedImageCount: number;
  extraction?: ProductImageExtractionDiagnostics;
}): ProductAnalysisDiagnostics {
  return {
    scrapedImageCount: input.scrapedImageCount,
    rankedImageCount: input.rankedImageCount,
    downloadedImageCount: input.downloadedImageCount,
    capturedAt: Date.now(),
    extraction: input.extraction,
  };
}

export function extractionDiagnosticsSummary(
  extraction: ProductImageExtractionDiagnostics | undefined,
  downloadedImageCount?: number,
): {
  candidatesFound: number;
  acceptedCount: number;
  rejectedCount: number;
  downloadedCount: number;
  shopifyJsAcceptedCount: number;
  rejectionLines: string[];
  sourceLines: string[];
} {
  if (!extraction) {
    return {
      candidatesFound: 0,
      acceptedCount: 0,
      rejectedCount: 0,
      downloadedCount: downloadedImageCount ?? 0,
      shopifyJsAcceptedCount: 0,
      rejectionLines: [],
      sourceLines: [],
    };
  }

  return {
    candidatesFound:
      extraction.preDedupeCandidateCount || extraction.candidateCount,
    acceptedCount: extraction.acceptedCount,
    rejectedCount: extraction.rejectedCount,
    downloadedCount: downloadedImageCount ?? 0,
    shopifyJsAcceptedCount: extraction.shopifyJsAcceptedCount,
    rejectionLines: formatExtractionRejectionSummary(extraction.rejectionReasons),
    sourceLines: [
      `shopify-json: ${extraction.sourceCounts["shopify-json"]}`,
      `shopify-js: ${extraction.sourceCounts["shopify-js"]}`,
      `json-ld: ${extraction.sourceCounts["json-ld"]}`,
      `gallery: ${extraction.sourceCounts.gallery}`,
      `html: ${extraction.sourceCounts.html}`,
    ],
  };
}
