export type ProductImageReason =
  | "product-gallery"
  | "variant-image"
  | "featured-image"
  | "lifestyle"
  | "measurement"
  | "logo";

export type ImageRejectionKind =
  | "measurement"
  | "logo"
  | "size-guide"
  | "lifestyle"
  | "small"
  | "duplicate"
  | "invalid-url"
  | "penalty"
  | "unknown";

export type ExtractedProductImage = {
  url: string;
  imageReason: ProductImageReason;
  source: string;
  priority: number;
  alt: string;
  parentClasses: string;
  width: number | null;
  height: number | null;
  assetKey: string;
  extractionPenalty: number;
};

export type ExtractionCandidateDiagnostic = {
  url: string;
  source: string;
  imageReason: ProductImageReason;
  accepted: boolean;
  rejectionReason: string | null;
};

export type ProductImageExtractionDiagnostics = {
  acceptedCount: number;
  rejectedCount: number;
  candidateCount: number;
  preDedupeCandidateCount: number;
  shopifyJsAcceptedCount: number;
  rejectionReasons: Record<string, number>;
  candidates: ExtractionCandidateDiagnostic[];
  rawSources: ExtractionRawSources;
  sourceCounts: ExtractionSourceCounts;
  shopifyJsProbe?: ShopifyJsProbeSnapshot;
};

export type ExtractionRawSources = {
  shopifyJson: number;
  shopifyJs: number;
  jsonLd: number;
  productMedia: number;
  gallery: number;
  htmlImages: number;
};

export type ExtractionSourceCounts = {
  "shopify-json": number;
  "shopify-js": number;
  "json-ld": number;
  gallery: number;
  html: number;
};

export type ShopifyJsProbeSnapshot = {
  attempted: boolean;
  ok: boolean;
  url: string | null;
  imagesFound: number;
  mediaFound: number;
  hasFeaturedImage: boolean;
  images?: Array<{
    url: string;
    alt?: string;
    width?: number | null;
    height?: number | null;
  }>;
};

export type ProductImageExtractionOptions = {
  shopifyJsProbe?: ShopifyJsProbeSnapshot;
};

export type ProductImageExtractionResult = {
  accepted: ExtractedProductImage[];
  diagnostics: ProductImageExtractionDiagnostics;
};

const MIN_TARGET_ACCEPTED = 4;
const MAX_ACCEPTED_IMAGES = 8;

const TRUSTED_SOURCES = new Set([
  "shopify-js",
  "shopify-product-json",
  "json-ld-product",
  "product__media",
  "product-gallery",
  "product-gallery__image",
  "featured-media",
  "variant-media",
  "data-product-media",
  "data-media-id",
  "product-media",
  "product-single__media",
  "thumbnail-list",
  "slider-mobile-gutter",
  "media-gallery",
]);

const SHOPIFY_PRODUCT_JSON_PATTERN =
  /<script[^>]+(?:id=["']ProductJson["']|type=["']application\/json["'][^>]*data-product-json)[^>]*>([\s\S]*?)<\/script>/gi;

const PRIMARY_GALLERY_PATTERNS: Array<{
  source: string;
  priority: number;
  pattern: RegExp;
}> = [
  {
    source: "product__media",
    priority: 3,
    pattern:
      /<(?:div|section|ul|figure|media-gallery)[^>]*class=["'][^"']*\bproduct__media\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|ul|figure|media-gallery)>/gi,
  },
  {
    source: "product-gallery",
    priority: 4,
    pattern:
      /<(?:div|section|ul|figure)[^>]*class=["'][^"']*\bproduct-gallery\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|ul|figure)>/gi,
  },
  {
    source: "product-gallery__image",
    priority: 5,
    pattern:
      /<(?:div|figure|li)[^>]*class=["'][^"']*\bproduct-gallery__image\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|figure|li)>/gi,
  },
  {
    source: "featured-media",
    priority: 6,
    pattern:
      /<(?:div|figure|li)[^>]*class=["'][^"']*\bfeatured-media\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|figure|li)>/gi,
  },
  {
    source: "variant-media",
    priority: 7,
    pattern:
      /<(?:div|figure|li|button)[^>]*class=["'][^"']*?(?:variant[-_ ]?media|product[-_ ]?variant(?:[-_ ]?media)?|variant[-_ ]?image)\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|figure|li|button)>/gi,
  },
];

const SHOPIFY_JS_PRIORITY = 0;

const PRODUCT_MEDIA_PATTERNS = PRIMARY_GALLERY_PATTERNS.filter((pattern) =>
  ["product__media", "featured-media", "variant-media"].includes(pattern.source),
);

const GALLERY_SELECTOR_PATTERNS = PRIMARY_GALLERY_PATTERNS.filter((pattern) =>
  ["product-gallery", "product-gallery__image"].includes(pattern.source),
);

const EXPANSION_GALLERY_PATTERNS: Array<{
  source: string;
  priority: number;
  pattern: RegExp;
}> = [
  {
    source: "data-product-media",
    priority: 8,
    pattern:
      /<[^>]+data-product-media[^>]*>([\s\S]*?)<\/[^>]+>/gi,
  },
  {
    source: "data-media-id",
    priority: 8,
    pattern: /<[^>]+data-media-id=["'][^"']+["'][^>]*>([\s\S]*?)<\/[^>]+>/gi,
  },
  {
    source: "product-media",
    priority: 8,
    pattern:
      /<(?:div|section|ul|figure|media-gallery)[^>]*class=["'][^"']*\bproduct-media\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|ul|figure|media-gallery)>/gi,
  },
  {
    source: "product-single__media",
    priority: 8,
    pattern:
      /<(?:div|section|ul|figure)[^>]*class=["'][^"']*\bproduct-single__media\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|ul|figure)>/gi,
  },
  {
    source: "thumbnail-list",
    priority: 9,
    pattern:
      /<(?:div|ul)[^>]*class=["'][^"']*\bthumbnail-list\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|ul)>/gi,
  },
  {
    source: "slider-mobile-gutter",
    priority: 9,
    pattern:
      /<(?:div|section)[^>]*class=["'][^"']*\bslider-mobile-gutter\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section)>/gi,
  },
  {
    source: "media-gallery",
    priority: 9,
    pattern:
      /<media-gallery[^>]*>([\s\S]*?)<\/media-gallery>/gi,
  },
];

const MEASUREMENT_PATTERN =
  /(?:size-guide|size_guide|size-chart|size_chart|sizechart|\bruler\b|measurement|measurements|how to measure|measuring guide|\bcm\b|\binches?\b|\bdimension)/i;

const SIZE_GUIDE_PATTERN =
  /(?:size-guide|size_guide|size-chart|size_chart|sizechart|fit-guide|fit_guide|sizing chart|size chart)/i;

const LOGO_PATTERN =
  /(?:\blogo\b|\bicon\b|\bbadge\b|brandmark|wordmark|favicon)/i;

const LIFESTYLE_SOFT_PATTERN =
  /(?:lifestyle|in[-_ ]use|in[-_ ]context|model|worn|wearing|styled|editorial|lookbook|campaign|hero-banner|banner|\bhands?\b|\bwrist\b|\bskin\b|\bclothing\b)/i;

const SKIP_URL_PATTERN =
  /(?:favicon|sprite|pixel|tracking|spacer|placeholder|avatar|emoji|1x1|blank|data:image)\b|\.svg(?:\?|$)/i;

const MIN_ICON_DIMENSION = 80;

export function normalizeShopifyAssetKey(url: string): string {
  try {
    const parsed = new URL(url);
    for (const key of ["width", "height", "crop", "v", "format"]) {
      parsed.searchParams.delete(key);
    }

    const pathname = parsed.pathname
      .replace(/_(\d+x\d+|\d+x)(?=\.[a-z]+$)/i, "")
      .replace(/\/(\d+x\d+|\d+x)\//i, "/");

    return `${parsed.hostname}${pathname}`.toLowerCase();
  } catch {
    return url.split("?")[0]?.toLowerCase() ?? url.toLowerCase();
  }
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

function resolveUrl(candidate: string, pageUrl: string): string | null {
  try {
    return new URL(candidate.trim(), pageUrl).href;
  } catch {
    return null;
  }
}

function isValidImageUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (SKIP_URL_PATTERN.test(url)) return false;
  return true;
}

function parseDimension(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseDimensionsFromUrl(url: string): {
  width: number | null;
  height: number | null;
} {
  const match = url.match(/(\d{2,4})x(\d{2,4})/i);
  if (!match) return { width: null, height: null };
  return {
    width: parseDimension(match[1]),
    height: parseDimension(match[2]),
  };
}

function urlResolutionScore(url: string): number {
  const fromPath = parseDimensionsFromUrl(url);
  let score = 0;
  if (fromPath.width) score += fromPath.width;
  if (fromPath.height) score += fromPath.height;

  try {
    const parsed = new URL(url);
    const width = parseDimension(parsed.searchParams.get("width") ?? undefined);
    const height = parseDimension(parsed.searchParams.get("height") ?? undefined);
    if (width) score += width;
    if (height) score += height;
  } catch {
    // ignore
  }

  if (!/_(\d+x\d+|\d+x|\d+)\./i.test(url)) score += 500;
  return score;
}

function pickBestUrl(urls: string[]): string | null {
  const unique = [...new Set(urls.filter(Boolean))];
  if (unique.length === 0) return null;

  return unique.sort((a, b) => urlResolutionScore(b) - urlResolutionScore(a))[0] ?? null;
}

function extractAttribute(tag: string, attribute: string): string {
  const pattern = new RegExp(
    `${attribute}\\s*=\\s*(?:["']([^"']*)["']|([^\\s>]+))`,
    "i",
  );
  const match = tag.match(pattern);
  return decodeHtmlEntities(match?.[1] ?? match?.[2] ?? "");
}

function extractImgTags(fragment: string): string[] {
  return fragment.match(/<img\b[^>]*>/gi) ?? [];
}

function extractUrlsFromImgTag(tag: string): string[] {
  const urls: string[] = [];
  const attributes = [
    "data-srcset",
    "srcset",
    "data-src",
    "data-original",
    "data-zoom",
    "src",
  ];

  for (const attribute of attributes) {
    const value = extractAttribute(tag, attribute);
    if (!value) continue;

    if (attribute.includes("srcset")) {
      for (const part of value.split(",")) {
        const candidate = part.trim().split(/\s+/)[0]?.trim();
        if (candidate) urls.push(candidate);
      }
      continue;
    }

    urls.push(value);
  }

  return urls;
}

function inferParentClasses(fragment: string, tagIndex: number): string {
  const before = fragment.slice(0, tagIndex);
  const classMatches = [...before.matchAll(/class=["']([^"']+)["']/gi)];
  return classMatches.slice(-3).map((match) => match[1]).join(" ");
}

function isSizeGuideFragment(fragment: string): boolean {
  return /(?:size chart|measurement guide|how to measure|fit guide|sizing chart)/i.test(
    fragment,
  );
}

function mapSourceToReason(
  source: string,
  alt: string,
  parentClasses: string,
): ProductImageReason {
  const context = `${source} ${alt} ${parentClasses}`.toLowerCase();

  if (/(?:variant|swatch)/i.test(context)) return "variant-image";
  if (/(?:featured|hero|primary|main)/i.test(context)) return "featured-image";
  if (LIFESTYLE_SOFT_PATTERN.test(context)) return "lifestyle";
  return "product-gallery";
}

function softPenalty(candidate: ExtractedProductImage): number {
  const context = `${candidate.url} ${candidate.alt} ${candidate.parentClasses}`.toLowerCase();
  let penalty = 0;
  if (LIFESTYLE_SOFT_PATTERN.test(context)) penalty += 12;
  if (candidate.imageReason === "lifestyle") penalty += 8;
  return penalty;
}

function appendImageValue(value: unknown, urls: string[]) {
  if (typeof value === "string") {
    urls.push(value);
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) appendImageValue(item, urls);
    return;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.src === "string") urls.push(record.src);
    if (typeof record.url === "string") urls.push(record.url);
    if (typeof record.contentUrl === "string") urls.push(record.contentUrl);
    if (typeof record.preview_image === "object" && record.preview_image) {
      appendImageValue(record.preview_image, urls);
    }
  }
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

function buildCandidate(input: {
  url: string;
  source: string;
  priority: number;
  alt?: string;
  parentClasses?: string;
  width?: number | null;
  height?: number | null;
  imageReason?: ProductImageReason;
}): ExtractedProductImage {
  const alt = input.alt ?? "";
  const parentClasses = input.parentClasses ?? "";
  const imageReason =
    input.imageReason ?? mapSourceToReason(input.source, alt, parentClasses);

  const candidate: ExtractedProductImage = {
    url: input.url,
    imageReason,
    source: input.source,
    priority: input.priority,
    alt,
    parentClasses,
    width: input.width ?? null,
    height: input.height ?? null,
    assetKey: normalizeShopifyAssetKey(input.url),
    extractionPenalty: 0,
  };

  candidate.extractionPenalty = softPenalty(candidate);
  return candidate;
}

function extractShopifyProductJsonCandidates(html: string): ExtractedProductImage[] {
  const candidates: ExtractedProductImage[] = [];
  let match = SHOPIFY_PRODUCT_JSON_PATTERN.exec(html);

  while (match) {
    try {
      const parsed = JSON.parse(match[1]) as Record<string, unknown>;
      const media = Array.isArray(parsed.media) ? parsed.media : [];

      for (const item of media) {
        if (!item || typeof item !== "object") continue;
        const record = item as Record<string, unknown>;
        const mediaType =
          typeof record.media_type === "string" ? record.media_type : "image";
        if (mediaType !== "image") continue;

        const urls: string[] = [];
        appendImageValue(record.preview_image, urls);
        appendImageValue(record.src, urls);
        appendImageValue(record.url, urls);

        const bestUrl = pickBestUrl(urls);
        if (!bestUrl) continue;

        const alt = typeof record.alt === "string" ? decodeHtmlEntities(record.alt) : "";
        const variantIds = record.variant_ids;
        const isVariant =
          Array.isArray(variantIds) && variantIds.length > 0
            ? true
            : /variant/i.test(String(record.id ?? ""));

        const assetKey =
          typeof record.id === "number" || typeof record.id === "string"
            ? `shopify-media:${record.id}`
            : normalizeShopifyAssetKey(bestUrl);

        candidates.push({
          ...buildCandidate({
            url: bestUrl,
            source: "shopify-product-json",
            priority: 1,
            alt,
            parentClasses: "ProductJson media",
            width: parseDimension(String(record.width ?? "")),
            height: parseDimension(String(record.height ?? "")),
            imageReason: isVariant ? "variant-image" : "featured-image",
          }),
          assetKey,
        });
      }

      const imageList = Array.isArray(parsed.images) ? parsed.images : [];
      for (const image of imageList) {
        const urls: string[] = [];
        appendImageValue(image, urls);
        const bestUrl = pickBestUrl(urls);
        if (!bestUrl) continue;

        candidates.push(
          buildCandidate({
            url: bestUrl,
            source: "shopify-product-json",
            priority: 1,
            alt: "",
            parentClasses: "ProductJson images",
            imageReason: "featured-image",
          }),
        );
      }
    } catch {
      // ignore invalid Shopify JSON blocks
    }

    match = SHOPIFY_PRODUCT_JSON_PATTERN.exec(html);
  }

  SHOPIFY_PRODUCT_JSON_PATTERN.lastIndex = 0;
  return candidates;
}

function extractShopifyJsCandidates(
  probe?: ShopifyJsProbeSnapshot,
): ExtractedProductImage[] {
  if (!probe?.ok || !probe.images?.length) return [];

  const candidates: ExtractedProductImage[] = [];

  for (const image of probe.images) {
    const candidate = buildCandidate({
      url: image.url,
      source: "shopify-js",
      priority: SHOPIFY_JS_PRIORITY,
      alt: image.alt ?? "",
      parentClasses: "shopify-js product",
      width: image.width ?? null,
      height: image.height ?? null,
      imageReason: "product-gallery",
    });

    console.log("[scrape] shopify-js candidate added", { url: candidate.url });
    candidates.push(candidate);
  }

  return candidates;
}

function extractJsonLdCandidates(html: string): ExtractedProductImage[] {
  const candidates: ExtractedProductImage[] = [];

  for (const block of extractJsonLdBlocks(html)) {
    walkJsonLd(block, (record) => {
      if (!isProductType(record["@type"]) && !record.image) return;

      const urls: string[] = [];
      appendImageValue(record.image, urls);
      const bestUrl = pickBestUrl(urls);
      if (!bestUrl) return;

      candidates.push(
        buildCandidate({
          url: bestUrl,
          source: "json-ld-product",
          priority: 2,
          alt: typeof record.name === "string" ? decodeHtmlEntities(record.name) : "",
          parentClasses: "json-ld Product",
          imageReason: "featured-image",
        }),
      );
    });
  }

  return candidates;
}

function extractGalleryCandidates(
  html: string,
  patterns: Array<{ source: string; priority: number; pattern: RegExp }>,
): ExtractedProductImage[] {
  const candidates: ExtractedProductImage[] = [];

  for (const { source, priority, pattern } of patterns) {
    let match = pattern.exec(html);
    while (match) {
      const fragment = match[1];
      if (isSizeGuideFragment(fragment)) {
        match = pattern.exec(html);
        continue;
      }

      const tags = extractImgTags(fragment);
      tags.forEach((tag) => {
        const tagIndex = fragment.indexOf(tag);
        const alt = extractAttribute(tag, "alt");
        const parentClasses = inferParentClasses(fragment, tagIndex);
        const width =
          parseDimension(extractAttribute(tag, "width")) ??
          parseDimensionsFromUrl(extractAttribute(tag, "src")).width;
        const height =
          parseDimension(extractAttribute(tag, "height")) ??
          parseDimensionsFromUrl(extractAttribute(tag, "src")).height;
        const bestUrl = pickBestUrl(extractUrlsFromImgTag(tag));
        if (!bestUrl) return;

        candidates.push(
          buildCandidate({
            url: bestUrl,
            source,
            priority,
            alt,
            parentClasses,
            width,
            height,
          }),
        );
      });

      match = pattern.exec(html);
    }
    pattern.lastIndex = 0;
  }

  return candidates;
}

function isTrustedSource(source: string): boolean {
  return TRUSTED_SOURCES.has(source);
}

function hardReject(
  candidate: ExtractedProductImage,
): ImageRejectionKind | null {
  const alt = candidate.alt.toLowerCase();
  const parentClasses = candidate.parentClasses.toLowerCase();
  const url = candidate.url.toLowerCase();
  const context = `${url} ${alt} ${parentClasses} ${candidate.source}`.toLowerCase();
  const trusted = isTrustedSource(candidate.source);

  if (MEASUREMENT_PATTERN.test(context) || /\bmeasurement\b|\bruler\b/.test(alt)) {
    return "measurement";
  }

  if (
    SIZE_GUIDE_PATTERN.test(context) ||
    /(?:size chart|size guide|sizing chart)/i.test(alt) ||
    (!trusted &&
      (/\bsize\b/.test(alt) ||
        (/\bsize\b/.test(parentClasses) && /\bguide\b/.test(parentClasses))))
  ) {
    return "size-guide";
  }

  if (LOGO_PATTERN.test(context)) {
    return "logo";
  }

  if (!trusted) {
    if (LIFESTYLE_SOFT_PATTERN.test(context) || candidate.imageReason === "lifestyle") {
      return "lifestyle";
    }
  }

  const urlDimensions = parseDimensionsFromUrl(candidate.url);
  const width = candidate.width ?? urlDimensions.width;
  const height = candidate.height ?? urlDimensions.height;

  if (width !== null && height !== null && width < MIN_ICON_DIMENSION && height < MIN_ICON_DIMENSION) {
    return "small";
  }

  if (!trusted && PENALTY_UNTRUSTED(context)) {
    return "penalty";
  }

  return null;
}

function PENALTY_UNTRUSTED(context: string): boolean {
  return /(?:sprite|tracking|placeholder|avatar|emoji)/i.test(context);
}

function countHtmlImageUrls(html: string): number {
  const tags = html.match(/<img\b[^>]*>/gi) ?? [];
  const urls = new Set<string>();

  for (const tag of tags) {
    for (const url of extractUrlsFromImgTag(tag)) {
      if (url.trim()) urls.add(url.trim());
    }
  }

  return urls.size;
}

function countRawSources(
  html: string,
  shopifyJsCandidateCount: number,
): ExtractionRawSources {
  const shopifyJson = extractShopifyProductJsonCandidates(html).length;
  const jsonLd = extractJsonLdCandidates(html).length;
  const productMedia = extractGalleryCandidates(html, PRODUCT_MEDIA_PATTERNS).length;
  const gallery = extractGalleryCandidates(html, [
    ...GALLERY_SELECTOR_PATTERNS,
    ...EXPANSION_GALLERY_PATTERNS,
  ]).length;

  return {
    shopifyJson,
    shopifyJs: shopifyJsCandidateCount,
    jsonLd,
    productMedia,
    gallery,
    htmlImages: countHtmlImageUrls(html),
  };
}

function buildSourceCounts(
  rawSources: ExtractionRawSources,
): ExtractionSourceCounts {
  return {
    "shopify-json": rawSources.shopifyJson,
    "shopify-js": rawSources.shopifyJs,
    "json-ld": rawSources.jsonLd,
    gallery: rawSources.productMedia + rawSources.gallery,
    html: rawSources.htmlImages,
  };
}

function logRejectedCandidate(diagnostic: ExtractionCandidateDiagnostic) {
  console.log("[scrape] rejected", {
    url: diagnostic.url,
    source: diagnostic.source,
    rejectionReason: diagnostic.rejectionReason,
  });
}

function dedupeByAssetKey(
  candidates: ExtractedProductImage[],
): ExtractedProductImage[] {
  const byAsset = new Map<string, ExtractedProductImage>();

  for (const candidate of candidates) {
    const existing = byAsset.get(candidate.assetKey);
    if (!existing) {
      byAsset.set(candidate.assetKey, candidate);
      continue;
    }

    const keepExisting =
      existing.priority < candidate.priority ||
      (existing.priority === candidate.priority &&
        urlResolutionScore(existing.url) >= urlResolutionScore(candidate.url));

    if (!keepExisting) {
      byAsset.set(candidate.assetKey, candidate);
    }
  }

  return [...byAsset.values()].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.extractionPenalty !== b.extractionPenalty) {
      return a.extractionPenalty - b.extractionPenalty;
    }
    return a.url.localeCompare(b.url);
  });
}

function summarizeRejections(
  candidates: ExtractionCandidateDiagnostic[],
): Record<string, number> {
  const summary: Record<string, number> = {};

  for (const candidate of candidates) {
    if (candidate.accepted || !candidate.rejectionReason) continue;
    const key = candidate.rejectionReason;
    summary[key] = (summary[key] ?? 0) + 1;
  }

  return summary;
}

function evaluateCandidates(
  rawCandidates: ExtractedProductImage[],
  pageUrl: string,
  acceptedAssetKeys: Set<string>,
): {
  accepted: ExtractedProductImage[];
  diagnostics: ExtractionCandidateDiagnostic[];
} {
  const accepted: ExtractedProductImage[] = [];
  const diagnostics: ExtractionCandidateDiagnostic[] = [];

  for (const candidate of rawCandidates) {
    const resolved = resolveUrl(candidate.url, pageUrl);
    if (!resolved || !isValidImageUrl(resolved)) {
      const diagnostic: ExtractionCandidateDiagnostic = {
        url: candidate.url,
        source: candidate.source,
        imageReason: candidate.imageReason,
        accepted: false,
        rejectionReason: "invalid-url",
      };
      diagnostics.push(diagnostic);
      logRejectedCandidate(diagnostic);
      continue;
    }

    const normalized: ExtractedProductImage = {
      ...candidate,
      url: resolved,
      assetKey: normalizeShopifyAssetKey(resolved),
    };

    if (acceptedAssetKeys.has(normalized.assetKey)) {
      const diagnostic: ExtractionCandidateDiagnostic = {
        url: normalized.url,
        source: normalized.source,
        imageReason: normalized.imageReason,
        accepted: false,
        rejectionReason: "duplicate",
      };
      diagnostics.push(diagnostic);
      logRejectedCandidate(diagnostic);
      continue;
    }

    const rejection = hardReject(normalized);
    if (rejection) {
      const diagnostic: ExtractionCandidateDiagnostic = {
        url: normalized.url,
        source: normalized.source,
        imageReason: normalized.imageReason,
        accepted: false,
        rejectionReason: rejection,
      };
      diagnostics.push(diagnostic);
      logRejectedCandidate(diagnostic);
      continue;
    }

    diagnostics.push({
      url: normalized.url,
      source: normalized.source,
      imageReason: normalized.imageReason,
      accepted: true,
      rejectionReason: null,
    });

    acceptedAssetKeys.add(normalized.assetKey);
    accepted.push(normalized);
  }

  return { accepted, diagnostics };
}

export function extractProductImagesWithDiagnostics(
  html: string,
  pageUrl: string,
  options: ProductImageExtractionOptions = {},
): ProductImageExtractionResult {
  const shopifyJsCandidates = extractShopifyJsCandidates(options.shopifyJsProbe);
  const rawSources = countRawSources(html, shopifyJsCandidates.length);
  const sourceCounts = buildSourceCounts(rawSources);

  console.log("[scrape] raw sources", {
    shopifyJson: rawSources.shopifyJson,
    jsonLd: rawSources.jsonLd,
    productMedia: rawSources.productMedia,
    gallery: rawSources.gallery,
    htmlImages: rawSources.htmlImages,
    shopifyJs: rawSources.shopifyJs,
  });

  const acceptedAssetKeys = new Set<string>();
  const allDiagnostics: ExtractionCandidateDiagnostic[] = [];
  let accepted: ExtractedProductImage[] = [];

  const shopifyJsonCandidates = extractShopifyProductJsonCandidates(html);
  const jsonLdCandidates = extractJsonLdCandidates(html);
  const productMediaCandidates = extractGalleryCandidates(
    html,
    PRODUCT_MEDIA_PATTERNS,
  );
  const gallerySelectorCandidates = extractGalleryCandidates(
    html,
    GALLERY_SELECTOR_PATTERNS,
  );
  const preDedupeCandidateCount =
    shopifyJsCandidates.length +
    shopifyJsonCandidates.length +
    jsonLdCandidates.length +
    productMediaCandidates.length +
    gallerySelectorCandidates.length;

  const mergedCandidates = dedupeByAssetKey([
    ...shopifyJsCandidates,
    ...shopifyJsonCandidates,
    ...jsonLdCandidates,
    ...productMediaCandidates,
    ...gallerySelectorCandidates,
  ]);

  const primaryResult = evaluateCandidates(
    mergedCandidates,
    pageUrl,
    acceptedAssetKeys,
  );
  accepted = primaryResult.accepted;
  allDiagnostics.push(...primaryResult.diagnostics);

  if (accepted.length < MIN_TARGET_ACCEPTED) {
    const expansionCandidates = dedupeByAssetKey(
      extractGalleryCandidates(html, EXPANSION_GALLERY_PATTERNS),
    ).filter((candidate) => !acceptedAssetKeys.has(candidate.assetKey));

    const expansionResult = evaluateCandidates(
      expansionCandidates,
      pageUrl,
      acceptedAssetKeys,
    );
    accepted = [...accepted, ...expansionResult.accepted];
    allDiagnostics.push(...expansionResult.diagnostics);
  }

  const finalAccepted = accepted.slice(0, MAX_ACCEPTED_IMAGES);
  const rejectedCount = allDiagnostics.filter((item) => !item.accepted).length;
  const shopifyJsAcceptedCount = finalAccepted.filter(
    (candidate) => candidate.source === "shopify-js",
  ).length;

  console.log("[scrape] extraction", {
    candidates: allDiagnostics.length,
    accepted: finalAccepted.length,
    rejected: rejectedCount,
    preDedupeCandidates: preDedupeCandidateCount,
    afterDedupeCandidates: mergedCandidates.length,
    shopifyJsAccepted: shopifyJsAcceptedCount,
  });

  return {
    accepted: finalAccepted,
    diagnostics: {
      acceptedCount: finalAccepted.length,
      rejectedCount,
      candidateCount: allDiagnostics.length,
      preDedupeCandidateCount,
      shopifyJsAcceptedCount,
      rejectionReasons: summarizeRejections(allDiagnostics),
      candidates: allDiagnostics,
      rawSources,
      sourceCounts,
      shopifyJsProbe: options.shopifyJsProbe,
    },
  };
}

export function extractProductImages(
  html: string,
  pageUrl: string,
): ExtractedProductImage[] {
  return extractProductImagesWithDiagnostics(html, pageUrl).accepted;
}

export function extractProductImageUrls(html: string, pageUrl: string): string[] {
  return extractProductImages(html, pageUrl).map((image) => image.url);
}

export function formatExtractionRejectionSummary(
  reasons: Record<string, number>,
): string[] {
  return Object.entries(reasons)
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => `${reason}: ${count}`);
}
