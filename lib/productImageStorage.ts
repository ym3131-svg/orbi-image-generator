import path from "node:path";
import type { ProductImage } from "@/lib/productMemory";
import type { RankedProductImage } from "@/lib/productImageRanking";
import {
  getImageStorage,
  imageExtensionFromContentType,
  mimeTypeFromExtension,
} from "@/lib/imageStorage.server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export async function downloadProductImages(
  productSlug: string,
  rankedImages: RankedProductImage[],
): Promise<ProductImage[]> {
  const storage = getImageStorage();
  const saved: ProductImage[] = [];

  console.log("[acquire] download start", {
    productSlug,
    rankedCount: rankedImages.length,
  });

  for (const [index, image] of rankedImages.entries()) {
    try {
      const response = await fetch(image.url, {
        headers: {
          Accept: "image/*",
          "User-Agent":
            "Mozilla/5.0 (compatible; ORBIProductMemory/1.0; +https://orbi.local)",
        },
        signal: AbortSignal.timeout(20_000),
        redirect: "follow",
      });

      if (!response.ok) {
        console.log("[acquire] download failed", {
          url: image.url,
          status: response.status,
          index,
        });
        continue;
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        console.log("[acquire] download skipped", {
          url: image.url,
          reason: "empty-or-too-large",
          bytes: buffer.byteLength,
          index,
        });
        continue;
      }

      const extension = imageExtensionFromContentType(
        response.headers.get("content-type"),
        image.url,
      );
      const filename = `image-${index + 1}.${extension}`;
      const localPath = await storage.save(
        `products/${productSlug}`,
        filename,
        buffer,
      );

      saved.push({
        id: `pimg-${productSlug}-${index + 1}`,
        url: image.url,
        localPath,
        score: image.score,
        role: image.role,
        enabled: true,
        isPrimary: index === 0,
      });
      console.log("[acquire] download saved", {
        url: image.url,
        localPath,
        index,
      });
    } catch (error) {
      console.log("[acquire] download error", {
        url: image.url,
        index,
        error: error instanceof Error ? error.message : "unknown",
      });
      continue;
    }
  }

  console.log("[acquire] download complete", {
    productSlug,
    savedCount: saved.length,
    rankedCount: rankedImages.length,
  });

  return saved;
}

export async function readLocalImageAsDataUrl(localPath: string): Promise<string | null> {
  const buffer = await getImageStorage().read(localPath);
  if (!buffer) return null;

  const extension = path.extname(localPath).slice(1);
  return `data:${mimeTypeFromExtension(extension)};base64,${buffer.toString("base64")}`;
}
