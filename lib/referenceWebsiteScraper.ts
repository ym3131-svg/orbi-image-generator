import {
  fetchScrapeHtml,
  normalizeScrapeUrl,
} from "@/lib/scrapeFetch";

const MAX_CANDIDATE_IMAGES = 24;
const MAX_EXTRA_PAGES = 2;

const SKIP_IMAGE_PATTERN =
  /(?:favicon|sprite|logo|icon|badge|pixel|tracking|spacer|placeholder|avatar|emoji|1x1|blank)\b|\.svg(?:\?|$)/i;

const PRODUCT_LINK_PATTERN =
  /<a[^>]+href=["']([^"']*(?:\/products?\/|\/shop\/|\/collections?\/[^"']+\/products?\/)[^"']*)["']/gi;

function resolveUrl(candidate: string, pageUrl: string): string | null {
  try {
    return new URL(candidate.trim(), pageUrl).href;
  } catch {
    return null;
  }
}

function isValidImageUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (SKIP_IMAGE_PATTERN.test(url)) return false;
  return true;
}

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

function extractImgCandidates(fragment: string): string[] {
  const urls: string[] = [];
  const patterns = [
    /<img[^>]+(?:data-srcset|srcset)=["']([^"']+)["']/gi,
    /<img[^>]+(?:data-src|data-original|data-zoom|src)=["']([^"']+)["']/gi,
    /(?:data-srcset|srcset)=["']([^"']+)["']/gi,
  ];

  for (const pattern of patterns) {
    let match = pattern.exec(fragment);
    while (match) {
      const raw = match[1];
      for (const part of raw.split(",")) {
        const candidate = part.trim().split(/\s+/)[0]?.trim();
        if (candidate) urls.push(candidate);
      }
      match = pattern.exec(fragment);
    }
  }

  return urls;
}

function extractShopifyCdnImages(html: string): string[] {
  const images: string[] = [];
  const shopifyMediaPattern =
    /https?:\/\/cdn\.shopify\.com\/[^\s"'\\]+?\.(?:jpg|jpeg|png|webp|gif)(?:\?[^\s"'\\]*)?/gi;
  let mediaMatch = shopifyMediaPattern.exec(html);
  while (mediaMatch) {
    images.push(mediaMatch[0]);
    mediaMatch = shopifyMediaPattern.exec(html);
  }
  return images;
}

function scoreImageUrl(url: string, index: number): number {
  let score = 100 - index;

  if (/cdn\.shopify\.com/i.test(url)) score += 20;
  if (/\/products?\//i.test(url)) score += 16;
  if (/gallery|product|variant|media|featured|hero|object|still/i.test(url)) {
    score += 10;
  }
  if (/\d{3,4}x\d{3,4}/.test(url)) score += 4;

  return score;
}

function dedupeAndLimitImages(candidates: string[], pageUrl: string): string[] {
  const scored = new Map<string, number>();

  candidates.forEach((candidate, index) => {
    const resolved = resolveUrl(candidate, pageUrl);
    if (!resolved || !isValidImageUrl(resolved)) return;

    const nextScore = scoreImageUrl(resolved, index);
    const existing = scored.get(resolved);
    if (existing === undefined || nextScore > existing) {
      scored.set(resolved, nextScore);
    }
  });

  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([url]) => url)
    .slice(0, MAX_CANDIDATE_IMAGES);
}

function extractImagesFromHtml(html: string, pageUrl: string): string[] {
  const orderedCandidates: string[] = [];

  for (const property of [
    "og:image",
    "og:image:url",
    "og:image:secure_url",
    "twitter:image",
  ]) {
    orderedCandidates.push(...extractMetaContent(html, property));
  }

  orderedCandidates.push(...extractShopifyCdnImages(html));
  orderedCandidates.push(...extractImgCandidates(html));

  return dedupeAndLimitImages(orderedCandidates, pageUrl);
}

function extractProductPageLinks(html: string, pageUrl: string): string[] {
  const links = new Set<string>();
  let match = PRODUCT_LINK_PATTERN.exec(html);

  while (match) {
    const resolved = resolveUrl(match[1], pageUrl);
    if (resolved && resolved !== pageUrl) {
      links.add(resolved);
    }
    match = PRODUCT_LINK_PATTERN.exec(html);
  }

  PRODUCT_LINK_PATTERN.lastIndex = 0;
  return [...links].slice(0, MAX_EXTRA_PAGES);
}

async function fetchPageHtml(url: string): Promise<string> {
  const { html } = await fetchScrapeHtml(url);
  return html;
}

export type ScrapedReferenceWebsite = {
  images: string[];
  scrapedPageUrls: string[];
};

export async function scrapeReferenceWebsite(
  websiteUrl: string,
): Promise<ScrapedReferenceWebsite> {
  const trimmedUrl = normalizeScrapeUrl(websiteUrl);
  if (!trimmedUrl) {
    throw new Error("A website URL is required.");
  }

  const homepageHtml = await fetchPageHtml(trimmedUrl);
  const images = new Set(extractImagesFromHtml(homepageHtml, trimmedUrl));
  const scrapedPageUrls = [trimmedUrl];

  const productLinks = extractProductPageLinks(homepageHtml, trimmedUrl);
  for (const productUrl of productLinks) {
    try {
      const html = await fetchPageHtml(productUrl);
      for (const image of extractImagesFromHtml(html, productUrl)) {
        images.add(image);
      }
      scrapedPageUrls.push(productUrl);
    } catch {
      continue;
    }
  }

  const deduped = [...images];
  if (deduped.length === 0) {
    throw new Error(
      "No representative images were found on this website. Try a brand homepage or shop page with visible product photography.",
    );
  }

  return {
    images: deduped.slice(0, MAX_CANDIDATE_IMAGES),
    scrapedPageUrls,
  };
}
