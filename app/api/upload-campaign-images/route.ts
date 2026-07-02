import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { finalizeProductImages } from "@/lib/productImageAssets";
import { inferUploadRole } from "@/lib/productImageUpload";
import type { ProductImage } from "@/lib/productMemory";
import {
  finalizeCreativeReferences,
  type CreativeReferenceImage,
} from "@/lib/creativeReferences";
import { MAX_CAMPAIGN_PRODUCT_IMAGES } from "@/lib/campaignGeneration";
import { MAX_CREATIVE_REFERENCES } from "@/lib/creativeReferences";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function extensionFromMimeType(mimeType: string, filename: string): string {
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "jpg";

  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".webp")) return "webp";
  return "jpg";
}

function slugFromSessionId(sessionId: string): string {
  return (
    sessionId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "campaign"
  );
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const kind = String(formData.get("kind") ?? "products").trim();
    const sessionId = String(formData.get("sessionId") ?? "campaign").trim();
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

    const slug = slugFromSessionId(sessionId);
    const folderName =
      kind === "creative-references" ? "creative-references" : "products";
    const folder = path.join(process.cwd(), "public", folderName, slug);
    await mkdir(folder, { recursive: true });

    const startIndex = Number.isFinite(existingCount)
      ? Math.max(0, existingCount)
      : 0;
    const maxCount =
      kind === "creative-references"
        ? MAX_CREATIVE_REFERENCES
        : MAX_CAMPAIGN_PRODUCT_IMAGES;

    const productImages: ProductImage[] = [];
    const creativeReferences: CreativeReferenceImage[] = [];

    for (const [offset, file] of files.entries()) {
      if (startIndex + offset >= maxCount) break;

      const index = startIndex + offset;
      const buffer = Buffer.from(await file.arrayBuffer());

      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        continue;
      }

      const extension = extensionFromMimeType(file.type, file.name);
      const filename = `upload-${index + 1}.${extension}`;
      const absolutePath = path.join(folder, filename);
      await writeFile(absolutePath, buffer);

      const localPath = `/${folderName}/${slug}/${filename}`;
      const isFirstOverall = startIndex === 0 && offset === 0;

      if (kind === "creative-references") {
        creativeReferences.push({
          id: `cref-${slug}-${index + 1}`,
          url: localPath,
          localPath,
          label: file.name.replace(/\.[^.]+$/, ""),
        });
      } else {
        productImages.push({
          id: `pimg-${slug}-upload-${index + 1}`,
          url: localPath,
          localPath,
          score: isFirstOverall ? 100 : Math.max(60, 90 - offset * 10),
          role: inferUploadRole(offset),
          enabled: true,
          isPrimary: isFirstOverall,
        });
      }
    }

    if (productImages.length === 0 && creativeReferences.length === 0) {
      throw new Error(
        "Could not save uploaded images. Use JPG, PNG, or WebP files under 8 MB.",
      );
    }

    return NextResponse.json({
      productImages:
        productImages.length > 0
          ? finalizeProductImages(productImages)
          : undefined,
      creativeReferences:
        creativeReferences.length > 0
          ? finalizeCreativeReferences(creativeReferences)
          : undefined,
    });
  } catch (error) {
    console.error("SERVER ERROR:", error);
    const err = ensureError(error);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
