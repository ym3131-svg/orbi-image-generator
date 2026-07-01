import { finalizeProductImages } from "@/lib/productImageAssets";
import type { ProductImage, ProductImageRole } from "@/lib/productMemory";
import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";

const UPLOAD_ROLES: ProductImageRole[] = [
  "front",
  "angle",
  "detail",
  "lifestyle",
];

export function inferUploadRole(index: number): ProductImageRole {
  return UPLOAD_ROLES[Math.min(index, UPLOAD_ROLES.length - 1)];
}

export async function uploadProductImageFiles(
  files: File[],
  input: {
    productId: string;
    productUrl?: string;
    existingImageCount?: number;
  },
): Promise<ProductImage[]> {
  if (files.length === 0) {
    throw new Error("Select at least one image to upload.");
  }

  const formData = new FormData();
  formData.append("productId", input.productId.trim() || "product");
  if (input.productUrl?.trim()) {
    formData.append("productUrl", input.productUrl.trim());
  }
  formData.append(
    "existingCount",
    String(Math.max(0, input.existingImageCount ?? 0)),
  );
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch("/api/upload-product-images", {
    method: "POST",
    body: formData,
  });

  const data = (await response.json()) as {
    productImages?: ProductImage[];
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  if (!data.productImages?.length) {
    throw new Error("Upload completed without saved product images.");
  }

  return finalizeProductImages(data.productImages);
}

export function mergeUploadedProductImages(
  existing: ProductImage[],
  uploaded: ProductImage[],
): ProductImage[] {
  if (uploaded.length === 0) return finalizeProductImages(existing);
  return finalizeProductImages([...existing, ...uploaded]);
}
