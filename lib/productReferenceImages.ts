import { getSourceOfTruthImages } from "@/lib/productImageAssets";
import { readLocalImageAsDataUrl } from "@/lib/productImageStorage";
import type { ProductImage } from "@/lib/productMemory";
import { MAX_PHOTOGRAPHY_REFERENCES } from "@/lib/productPhotography";

export { MIN_PHOTOGRAPHY_REFERENCES, MAX_PHOTOGRAPHY_REFERENCES } from "@/lib/productPhotography";

const MAX_REFERENCE_BYTES = 8 * 1024 * 1024;

function guessMimeType(url: string, contentType: string | null): string {
  if (contentType?.startsWith("image/")) {
    return contentType.split(";")[0]?.trim() || "image/jpeg";
  }

  const lower = url.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

async function fetchRemoteImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "image/*",
        "User-Agent":
          "Mozilla/5.0 (compatible; ORBIProductReference/1.0; +https://orbi.local)",
      },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });

    if (!response.ok) return null;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_REFERENCE_BYTES) {
      return null;
    }

    const mimeType = guessMimeType(url, response.headers.get("content-type"));
    return `data:${mimeType};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function resolveProductImageDataUrl(
  image: ProductImage,
): Promise<string | null> {
  if (image.localPath) {
    const local = await readLocalImageAsDataUrl(image.localPath);
    if (local) return local;
  }

  if (image.url.trim()) {
    if (image.url.startsWith("data:image/")) return image.url;
    if (image.url.startsWith("/")) return readLocalImageAsDataUrl(image.url);
    return fetchRemoteImageAsDataUrl(image.url);
  }

  return null;
}

export async function resolveProductReferenceDataUrls(
  images: ProductImage[],
): Promise<string[]> {
  const prioritized = getSourceOfTruthImages(images).slice(
    0,
    MAX_PHOTOGRAPHY_REFERENCES,
  );
  const resolved: string[] = [];

  for (const image of prioritized) {
    const dataUrl = await resolveProductImageDataUrl(image);
    if (dataUrl) resolved.push(dataUrl);
  }

  return resolved;
}

import { dataUrlToBuffer } from "@/lib/dataUrl";

export { dataUrlToBuffer } from "@/lib/dataUrl";
