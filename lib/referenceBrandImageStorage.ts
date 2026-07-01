import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { RankedReferenceImage } from "@/lib/referenceImageRanking";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function extensionFromContentType(contentType: string | null, url: string): string {
  if (contentType?.includes("png")) return "png";
  if (contentType?.includes("webp")) return "webp";
  if (contentType?.includes("gif")) return "gif";
  if (contentType?.includes("jpeg") || contentType?.includes("jpg")) {
    return "jpg";
  }

  const lower = url.toLowerCase();
  if (lower.includes(".png")) return "png";
  if (lower.includes(".webp")) return "webp";
  if (lower.includes(".gif")) return "gif";
  return "jpg";
}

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
  const folder = path.join(
    process.cwd(),
    "public",
    "creative-references",
    `brand-${brandSlug}`,
  );
  await mkdir(folder, { recursive: true });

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

      const extension = extensionFromContentType(
        response.headers.get("content-type"),
        image.url,
      );
      const filename = `ref-${index + 1}.${extension}`;
      const absolutePath = path.join(folder, filename);
      await writeFile(absolutePath, buffer);

      saved.push({
        id: `cref-brand-${brandSlug}-${index + 1}`,
        url: image.url,
        localPath: `/creative-references/brand-${brandSlug}/${filename}`,
        label: `Reference ${index + 1}`,
        source: "brand-import",
      });
    } catch {
      continue;
    }
  }

  return saved;
}
