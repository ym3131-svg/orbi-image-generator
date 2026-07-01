import type { ProductImageRole } from "@/lib/productMemory";
import { normalizeShopifyAssetKey } from "@/lib/productImageExtraction";

export type RankedProductImage = {
  url: string;
  score: number;
  role: ProductImageRole;
};

const MAX_RANKED_IMAGES = 8;
const MAX_SOURCE_OF_TRUTH_IMAGES = 4;

const HARD_REJECT_URL_PATTERN =
  /(?:size-guide|size_guide|size-chart|size_chart|sizechart|\bruler\b|measurement|measurements|\blogo\b|\bicon\b|\bbadge\b)/i;

const POSITIVE_URL_PATTERN =
  /(?:product|gallery|variant|media|hero|main|front|primary|featured|isolated|packshot|studio|white[-_ ]background|cdn\.shopify\.com\/.*\/products)/i;

const NEGATIVE_URL_PATTERN =
  /(?:packaging|package|box|hand|hands|finger|logo|label|badge|banner|lifestyle|model|worn|wearing|flatlay|group|collection|swatch|icon|sprite|avatar|social|instagram|facebook|twitter)/i;

const DETAIL_URL_PATTERN = /(?:detail|macro|close|zoom|texture|grain)/i;
const LIFESTYLE_URL_PATTERN = /(?:lifestyle|context|scene|environment|in[-_ ]use)/i;
const ANGLE_URL_PATTERN = /(?:angle|side|profile|three[-_ ]quarter|45|back|rear)/i;

function scoreImageUrl(url: string, index: number): number {
  let score = 100 - index;

  if (POSITIVE_URL_PATTERN.test(url)) score += 24;
  if (NEGATIVE_URL_PATTERN.test(url)) score -= 35;
  if (/cdn\.shopify\.com/i.test(url)) score += 12;
  if (/\d{3,4}x\d{3,4}/.test(url)) score += 8;
  if (/(?:white|neutral|plain|seamless)/i.test(url)) score += 6;
  if (/\.(?:jpg|jpeg|png|webp)(?:\?|$)/i.test(url)) score += 4;

  return score;
}

function inferRole(url: string, rankIndex: number): ProductImageRole {
  if (DETAIL_URL_PATTERN.test(url)) return "detail";
  if (LIFESTYLE_URL_PATTERN.test(url)) return "lifestyle";
  if (ANGLE_URL_PATTERN.test(url)) return "angle";
  if (rankIndex === 0) return "front";
  if (rankIndex === 1) return "angle";
  if (rankIndex === 2) return "detail";
  return "lifestyle";
}

export function rankProductImages(urls: string[]): RankedProductImage[] {
  const productUrls = urls.filter((url) => !HARD_REJECT_URL_PATTERN.test(url));

  const scored = productUrls.map((url, index) => ({
    url,
    score: scoreImageUrl(url, index),
    role: inferRole(url, index),
  }));

  const deduped = new Map<string, RankedProductImage>();
  for (const item of scored.sort((a, b) => b.score - a.score)) {
    const assetKey = normalizeShopifyAssetKey(item.url);
    const existing = deduped.get(assetKey);
    if (!existing || item.score > existing.score) {
      deduped.set(assetKey, item);
    }
  }

  return [...deduped.values()]
    .slice(0, MAX_RANKED_IMAGES)
    .map((item, index) => ({
      ...item,
      role: inferRole(item.url, index),
      score: Math.max(0, item.score - (index >= MAX_SOURCE_OF_TRUTH_IMAGES ? 5 : 0)),
    }));
}
