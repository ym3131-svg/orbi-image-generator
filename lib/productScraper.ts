import {
  extractProductImagesWithDiagnostics,
  type ProductImageExtractionDiagnostics,
  type ProductImageExtractionOptions,
} from "@/lib/productImageExtraction";
import {
  probeShopifyProductJs,
  type ShopifyJsProbeResult,
} from "@/lib/shopifyProductJsProbe";
import { fetchScrapeHtml, normalizeScrapeUrl } from "@/lib/scrapeFetch";

export type ScrapedProduct = {
  title: string;
  description: string;
  images: string[];
  extractedImages: ReturnType<typeof extractProductImagesWithDiagnostics>["accepted"];
  extractionDiagnostics: ProductImageExtractionDiagnostics;
};

const SHOPIFY_PRODUCT_JSON_PATTERN =
  /<script[^>]+(?:id=["']ProductJson["']|type=["']application\/json["'][^>]*data-product-json)[^>]*>([\s\S]*?)<\/script>/gi;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function extractMetaContent(html: string, property: string): string[] {
  const results: string[] = [];
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      "gi",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      "gi",
    ),
  ];

  for (const pattern of patterns) {
    let match = pattern.exec(html);
    while (match) {
      results.push(decodeHtmlEntities(match[1]));
      match = pattern.exec(html);
    }
  }

  return results;
}

function extractTitleTag(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtmlEntities(match[1].replace(/\s+/g, " ")) : "";
}

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const matches = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );

  for (const match of matches) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch {
      continue;
    }
  }

  return blocks;
}

function walkJsonLd(node: unknown, visit: (record: Record<string, unknown>) => void) {
  if (!node) return;

  if (Array.isArray(node)) {
    for (const item of node) walkJsonLd(item, visit);
    return;
  }

  if (typeof node !== "object") return;

  const record = node as Record<string, unknown>;
  visit(record);

  for (const value of Object.values(record)) {
    if (value && typeof value === "object") walkJsonLd(value, visit);
  }
}

function isProductType(typeValue: unknown): boolean {
  const types = Array.isArray(typeValue) ? typeValue : [typeValue];
  return types.some(
    (type) => typeof type === "string" && type.toLowerCase().includes("product"),
  );
}

function extractJsonLdProductFields(html: string): {
  title: string;
  description: string;
} {
  let title = "";
  let description = "";

  for (const block of extractJsonLdBlocks(html)) {
    walkJsonLd(block, (record) => {
      if (!isProductType(record["@type"])) return;

      if (!title && typeof record.name === "string") {
        title = decodeHtmlEntities(record.name);
      }
      if (!description && typeof record.description === "string") {
        description = decodeHtmlEntities(record.description);
      }
    });
  }

  return { title, description };
}

function extractShopifyProductTitle(html: string): string {
  let match = SHOPIFY_PRODUCT_JSON_PATTERN.exec(html);
  while (match) {
    try {
      const parsed = JSON.parse(match[1]) as Record<string, unknown>;
      if (typeof parsed.title === "string" && parsed.title.trim()) {
        SHOPIFY_PRODUCT_JSON_PATTERN.lastIndex = 0;
        return decodeHtmlEntities(parsed.title);
      }
    } catch {
      // ignore invalid Shopify JSON blocks
    }
    match = SHOPIFY_PRODUCT_JSON_PATTERN.exec(html);
  }

  SHOPIFY_PRODUCT_JSON_PATTERN.lastIndex = 0;
  return "";
}

function extractTitle(html: string): string {
  const shopifyTitle = extractShopifyProductTitle(html);
  if (shopifyTitle) return shopifyTitle;

  const jsonLd = extractJsonLdProductFields(html);
  if (jsonLd.title) return jsonLd.title;

  for (const property of ["og:title", "twitter:title"]) {
    const [value] = extractMetaContent(html, property);
    if (value) return value;
  }

  return extractTitleTag(html);
}

function extractDescription(html: string): string {
  const jsonLd = extractJsonLdProductFields(html);
  if (jsonLd.description) return jsonLd.description;

  for (const property of ["og:description", "description", "twitter:description"]) {
    const [value] = extractMetaContent(html, property);
    if (value) return value;
  }

  return "";
}

export function parseProductPage(
  html: string,
  pageUrl: string,
  shopifyJsProbe?: ShopifyJsProbeResult,
): ScrapedProduct {
  const extractionOptions: ProductImageExtractionOptions | undefined =
    shopifyJsProbe
      ? {
          shopifyJsProbe: {
            attempted: shopifyJsProbe.attempted,
            ok: shopifyJsProbe.ok,
            url: shopifyJsProbe.url,
            imagesFound: shopifyJsProbe.imagesFound,
            mediaFound: shopifyJsProbe.mediaFound,
            hasFeaturedImage: shopifyJsProbe.hasFeaturedImage,
            images: shopifyJsProbe.images,
          },
        }
      : undefined;

  const extraction = extractProductImagesWithDiagnostics(
    html,
    pageUrl,
    extractionOptions ?? {},
  );

  return {
    title: extractTitle(html),
    description: extractDescription(html),
    images: extraction.accepted.map((image) => image.url),
    extractedImages: extraction.accepted,
    extractionDiagnostics: extraction.diagnostics,
  };
}

export async function scrapeProduct(productUrl: string): Promise<ScrapedProduct> {
  const trimmedUrl = normalizeScrapeUrl(productUrl);
  if (!trimmedUrl) {
    throw new Error("A product URL is required.");
  }

  const shopifyJsProbe = await probeShopifyProductJs(trimmedUrl);

  const { html } = await fetchScrapeHtml(trimmedUrl);
  return parseProductPage(html, trimmedUrl, shopifyJsProbe);
}
