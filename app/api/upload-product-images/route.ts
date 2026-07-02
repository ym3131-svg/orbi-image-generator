import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { finalizeProductImages } from "@/lib/productImageAssets";
import { inferUploadRole } from "@/lib/productImageUpload";
import type { ProductImage } from "@/lib/productMemory";
import { productSlugFromUrl } from "@/lib/productMemory";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function extensionFromMimeType(mimeType: string, filename: string): string {
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("gif")) return "gif";
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "jpg";

  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".webp")) return "webp";
  if (lower.endsWith(".gif")) return "gif";
  return "jpg";
}

function slugFromProductId(productId: string): string {
  return productId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "product";
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const productId = String(formData.get("productId") ?? "product").trim();
    const productUrl = String(formData.get("productUrl") ?? "").trim();
    const existingCount = Number(formData.get("existingCount") ?? 0);
    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No image files were provided." },
        { status: 400 },
      );
    }

    const slug = productUrl
      ? productSlugFromUrl(productUrl, productId)
      : slugFromProductId(productId);

    const folder = path.join(process.cwd(), "public", "products", slug);
    await mkdir(folder, { recursive: true });

    const saved: ProductImage[] = [];
    const startIndex = Number.isFinite(existingCount)
      ? Math.max(0, existingCount)
      : 0;

    for (const [offset, file] of files.entries()) {
      const index = startIndex + offset;
      const buffer = Buffer.from(await file.arrayBuffer());

      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        continue;
      }

      const extension = extensionFromMimeType(file.type, file.name);
      const filename = `upload-${index + 1}.${extension}`;
      const absolutePath = path.join(folder, filename);
      await writeFile(absolutePath, buffer);

      const localPath = `/products/${slug}/${filename}`;
      const isFirstOverall = startIndex === 0 && offset === 0;

      saved.push({
        id: `pimg-${slug}-upload-${index + 1}`,
        url: localPath,
        localPath,
        score: isFirstOverall ? 100 : Math.max(60, 90 - offset * 10),
        role: inferUploadRole(offset),
        enabled: true,
        isPrimary: isFirstOverall,
      });
    }

    if (saved.length === 0) {
      throw new Error(
        "Could not save uploaded images. Use JPG, PNG, or WebP files under 8 MB.",
      );
    }

    return NextResponse.json({
      productImages: finalizeProductImages(saved),
    });
  } catch (error) {
    console.error("SERVER ERROR:", error);

    const err = ensureError(error);

    return Response.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}
