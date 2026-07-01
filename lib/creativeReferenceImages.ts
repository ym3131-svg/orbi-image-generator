import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { readLocalImageAsDataUrl } from "@/lib/productImageStorage";

const MAX_REFERENCE_BYTES = 8 * 1024 * 1024;

async function fetchRemoteImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "image/*",
        "User-Agent":
          "Mozilla/5.0 (compatible; ORBICreativeReference/1.0; +https://orbi.local)",
      },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });

    if (!response.ok) return null;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_REFERENCE_BYTES) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "image/jpeg";
    const mimeType = contentType.split(";")[0]?.trim() || "image/jpeg";
    return `data:${mimeType};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function resolveCreativeReferenceDataUrl(
  image: CreativeReferenceImage,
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

export async function resolveCreativeReferenceDataUrls(
  images: CreativeReferenceImage[],
): Promise<string[]> {
  const resolved: string[] = [];

  for (const image of images) {
    const dataUrl = await resolveCreativeReferenceDataUrl(image);
    if (dataUrl) resolved.push(dataUrl);
  }

  return resolved;
}
