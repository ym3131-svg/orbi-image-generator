import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { RankedReferenceImage } from "@/lib/referenceImageRanking";
import {
  getImageStorage,
  imageExtensionFromContentType,
} from "@/lib/imageStorage.server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function referenceBrandSlug(brandName: string, websiteUrl: string): string {
  const fromName = brandName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (fromName) return fromName;

  try {
    const host =
      new URL(
        websiteUrl.trim().startsWith("http")
          ? websiteUrl.trim()
          : `https://${websiteUrl.trim()}`,
      ).hostname
        .replace(/^www\./, "")
        .split(".")[0] ?? "brand";

    return host.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "brand-ref";
  } catch {
    return "brand-ref";
  }
}

export async function downloadReferenceBrandImages(
  brandSlug: string,
  rankedImages: RankedReferenceImage[],
): Promise<CreativeReferenceImage[]> {
  const storage = getImageStorage();
  const saved: CreativeReferenceImage[] = [];

  for (const [index, image] of rankedImages.entries()) {
    try {
      const response = await fetch(image.url, {
        headers: {
          Accept: "image/*",
          "User-Agent":
            "Mozilla/5.0 (compatible; ORBIReferenceBrand/1.0; +https://orbi.local)",
        },
        signal: AbortSignal.timeout(20_000),
        redirect: "follow",
      });

      if (!response.ok) continue;

      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        continue;
      }

      const extension = imageExtensionFromContentType(
        response.headers.get("content-type"),
        image.url,
      );
      const filename = `ref-${index + 1}.${extension}`;
      const localPath = await storage.save(
        `creative-references/brand-${brandSlug}`,
        filename,
        buffer,
      );

      saved.push({
        id: `cref-brand-${brandSlug}-${index + 1}`,
        url: image.url,
        localPath,
        label: `Reference ${index + 1}`,
        source: "brand-import",
      });
    } catch {
      continue;
    }
  }

  return saved;
}
