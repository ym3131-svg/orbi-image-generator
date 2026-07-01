export type RankedReferenceImage = {
  url: string;
  score: number;
};

export const MAX_REFERENCE_VISION_IMAGES = 6;

const POSITIVE_URL_PATTERN =
  /(?:product|gallery|variant|media|hero|main|front|primary|featured|packshot|studio|object|still|item|cdn\.shopify\.com\/.*\/products)/i;

const NEGATIVE_URL_PATTERN =
  /(?:logo|label|badge|banner|icon|sprite|avatar|social|instagram|facebook|twitter|newsletter|footer|header|map|payment|shipping|trust|review-star)/i;

const LIFESTYLE_POSITIVE_PATTERN =
  /(?:lifestyle|context|scene|editorial|lookbook|campaign)/i;

function scoreReferenceImageUrl(url: string, index: number): number {
  let score = 100 - index;

  if (POSITIVE_URL_PATTERN.test(url)) score += 28;
  if (LIFESTYLE_POSITIVE_PATTERN.test(url)) score += 10;
  if (NEGATIVE_URL_PATTERN.test(url)) score -= 40;
  if (/cdn\.shopify\.com/i.test(url)) score += 14;
  if (/\d{3,4}x\d{3,4}/.test(url)) score += 8;
  if (/(?:white|neutral|plain|seamless|marble|stone|linen)/i.test(url)) {
    score += 6;
  }
  if (/\.(?:jpg|jpeg|png|webp)(?:\?|$)/i.test(url)) score += 4;

  return score;
}

export function rankReferenceImages(urls: string[]): RankedReferenceImage[] {
  const scored = urls.map((url, index) => ({
    url,
    score: scoreReferenceImageUrl(url, index),
  }));

  const deduped = new Map<string, RankedReferenceImage>();
  for (const item of scored.sort((a, b) => b.score - a.score)) {
    if (!deduped.has(item.url)) {
      deduped.set(item.url, item);
    }
  }

  return [...deduped.values()].slice(0, MAX_REFERENCE_VISION_IMAGES);
}
