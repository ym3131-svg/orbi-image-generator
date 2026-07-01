import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ProductImage } from "@/lib/productMemory";
import type { RankedProductImage } from "@/lib/productImageRanking";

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

export async function downloadProductImages(
  productSlug: string,
  rankedImages: RankedProductImage[],
): Promise<ProductImage[]> {
  const folder = path.join(process.cwd(), "public", "products", productSlug);
  await mkdir(folder, { recursive: true });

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

      const extension = extensionFromContentType(
        response.headers.get("content-type"),
        image.url,
      );
      const filename = `image-${index + 1}.${extension}`;
      const absolutePath = path.join(folder, filename);
      await writeFile(absolutePath, buffer);

      saved.push({
        id: `pimg-${productSlug}-${index + 1}`,
        url: image.url,
        localPath: `/products/${productSlug}/${filename}`,
        score: image.score,
        role: image.role,
        enabled: true,
        isPrimary: index === 0,
      });
      console.log("[acquire] download saved", {
        url: image.url,
        localPath: `/products/${productSlug}/${filename}`,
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
  try {
    const absolutePath = path.join(
      process.cwd(),
      "public",
      localPath.replace(/^\//, ""),
    );
    const buffer = await readFile(absolutePath);
    const extension = path.extname(absolutePath).slice(1).toLowerCase();
    const mimeType =
      extension === "png"
        ? "image/png"
        : extension === "webp"
          ? "image/webp"
          : extension === "gif"
            ? "image/gif"
            : "image/jpeg";
    return `data:${mimeType};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}
