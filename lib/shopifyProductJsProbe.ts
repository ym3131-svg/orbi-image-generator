import { normalizeShopifyAssetKey } from "@/lib/productImageExtraction";
import { fetchScrape, SCRAPE_JSON_HEADERS } from "@/lib/scrapeFetch";

export type ShopifyJsImageRecord = {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
};

export type ShopifyJsProbeResult = {
  attempted: boolean;
  ok: boolean;
  url: string | null;
  imagesFound: number;
  mediaFound: number;
  hasFeaturedImage: boolean;
  images: ShopifyJsImageRecord[];
};

export function parseShopifyProductHandle(
  productUrl: string,
): { origin: string; handle: string } | null {
  try {
    const url = new URL(productUrl.trim());
    const match = url.pathname.match(/\/products\/([^/?#]+)/i);
    if (!match?.[1]) return null;

    return {
      origin: url.origin,
      handle: decodeURIComponent(match[1]),
    };
  } catch {
    return null;
  }
}

function parseDimension(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function appendImageUrls(value: unknown, urls: string[]) {
  if (typeof value === "string") {
    urls.push(value);
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) appendImageUrls(item, urls);
    return;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.src === "string") urls.push(record.src);
    if (typeof record.url === "string") urls.push(record.url);
    if (typeof record.contentUrl === "string") urls.push(record.contentUrl);
    if (record.preview) appendImageUrls(record.preview, urls);
    if (record.preview_image) appendImageUrls(record.preview_image, urls);
  }
}

function pickBestUrl(urls: string[]): string | null {
  const unique = [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
  if (unique.length === 0) return null;

  return unique.sort((a, b) => {
    const score = (url: string) => {
      let value = 0;
      const match = url.match(/_(\d+)x(?:\d+)?\./i);
      if (match?.[1]) value += Number.parseInt(match[1], 10);
      if (!/_(\d+x\d+|\d+x|\d+)\./i.test(url)) value += 500;
      return value;
    };
    return score(b) - score(a);
  })[0] ?? null;
}

function normalizeShopifyJsUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return trimmed;
}

export function extractShopifyJsImages(
  data: Record<string, unknown>,
): ShopifyJsImageRecord[] {
  const results: ShopifyJsImageRecord[] = [];
  const seen = new Set<string>();

  const addRecord = (record: ShopifyJsImageRecord) => {
    const normalizedUrl = normalizeShopifyJsUrl(record.url);
    const assetKey = normalizeShopifyAssetKey(normalizedUrl);
    if (seen.has(assetKey)) return;
    seen.add(assetKey);
    results.push({
      ...record,
      url: normalizedUrl,
    });
  };

  const media = Array.isArray(data.media) ? data.media : [];
  for (const item of media) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const mediaType =
      typeof record.media_type === "string" ? record.media_type : "image";
    if (mediaType !== "image") continue;

    const urls: string[] = [];
    appendImageUrls(record.preview_image, urls);
    appendImageUrls(record.src, urls);
    appendImageUrls(record.url, urls);
    const bestUrl = pickBestUrl(urls);
    if (!bestUrl) continue;

    addRecord({
      url: bestUrl,
      alt: typeof record.alt === "string" ? record.alt : "",
      width: parseDimension(record.width),
      height: parseDimension(record.height),
    });
  }

  const imageList = Array.isArray(data.images) ? data.images : [];
  if (results.length === 0) {
    for (const image of imageList) {
    const urls: string[] = [];
    appendImageUrls(image, urls);
    const bestUrl = pickBestUrl(urls);
    if (!bestUrl) continue;

    addRecord({
      url: bestUrl,
      alt: typeof image === "object" && image && typeof (image as { alt?: string }).alt === "string"
        ? (image as { alt: string }).alt
        : "",
      width:
        typeof image === "object" && image
          ? parseDimension((image as { width?: unknown }).width)
          : null,
      height:
        typeof image === "object" && image
          ? parseDimension((image as { height?: unknown }).height)
          : null,
    });
    }
  }

  if (data.featured_image) {
    const urls: string[] = [];
    appendImageUrls(data.featured_image, urls);
    const bestUrl = pickBestUrl(urls);
    if (bestUrl) {
      const normalizedBestUrl = normalizeShopifyJsUrl(bestUrl);
      const featured = results.find(
        (item) =>
          normalizeShopifyAssetKey(item.url) ===
          normalizeShopifyAssetKey(normalizedBestUrl),
      );
      if (featured) {
        results.splice(results.indexOf(featured), 1);
        results.unshift(featured);
      }
    }
  }

  return results;
}

function countShopifyJsPayload(data: Record<string, unknown>): {
  imagesFound: number;
  mediaFound: number;
  hasFeaturedImage: boolean;
} {
  const images = Array.isArray(data.images) ? data.images.length : 0;
  const media = Array.isArray(data.media)
    ? data.media.filter((item) => {
        if (!item || typeof item !== "object") return false;
        const record = item as Record<string, unknown>;
        const mediaType =
          typeof record.media_type === "string" ? record.media_type : "image";
        return mediaType === "image";
      }).length
    : 0;
  const hasFeaturedImage = Boolean(data.featured_image);

  return {
    imagesFound: images,
    mediaFound: media,
    hasFeaturedImage,
  };
}

export async function probeShopifyProductJs(
  productUrl: string,
): Promise<ShopifyJsProbeResult> {
  const parsed = parseShopifyProductHandle(productUrl);
  if (!parsed) {
    return {
      attempted: false,
      ok: false,
      url: null,
      imagesFound: 0,
      mediaFound: 0,
      hasFeaturedImage: false,
      images: [],
    };
  }

  const jsUrl = `${parsed.origin}/products/${parsed.handle}.js`;

  try {
    const response = await fetchScrape(jsUrl, {
      headers: SCRAPE_JSON_HEADERS,
      timeoutMs: 15_000,
    });

    if (!response.ok) {
      console.log("[scrape] shopify json", {
        images: 0,
        ok: false,
        status: response.status,
        url: jsUrl,
      });
      return {
        attempted: true,
        ok: false,
        url: jsUrl,
        imagesFound: 0,
        mediaFound: 0,
        hasFeaturedImage: false,
        images: [],
      };
    }

    const data = (await response.json()) as Record<string, unknown>;
    const counts = countShopifyJsPayload(data);
    const images = extractShopifyJsImages(data);

    console.log("[scrape] shopify json", {
      images: counts.imagesFound,
      media: counts.mediaFound,
      featured_image: counts.hasFeaturedImage,
      url: jsUrl,
    });

    return {
      attempted: true,
      ok: true,
      url: jsUrl,
      imagesFound: counts.imagesFound,
      mediaFound: counts.mediaFound,
      hasFeaturedImage: counts.hasFeaturedImage,
      images,
    };
  } catch (error) {
    console.log("[scrape] shopify json", {
      images: 0,
      ok: false,
      url: jsUrl,
      error: error instanceof Error ? error.message : "fetch failed",
    });

    return {
      attempted: true,
      ok: false,
      url: jsUrl,
      imagesFound: 0,
      mediaFound: 0,
      hasFeaturedImage: false,
      images: [],
    };
  }
}
