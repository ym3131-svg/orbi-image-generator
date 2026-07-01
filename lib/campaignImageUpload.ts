import { finalizeProductImages } from "@/lib/productImageAssets";
import type { ProductImage } from "@/lib/productMemory";
import {
  finalizeCreativeReferences,
  type CreativeReferenceImage,
} from "@/lib/creativeReferences";
import type { ProductDetectionMode } from "@/lib/campaignGeneration";
import type { ProductGroupDetectionResult } from "@/lib/productGroups";
import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";

export const CAMPAIGN_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

export async function uploadCampaignImages(
  files: File[],
  input: {
    kind: "products" | "creative-references";
    sessionId: string;
    existingCount?: number;
  },
): Promise<{ productImages?: ProductImage[]; creativeReferences?: CreativeReferenceImage[] }> {
  if (files.length === 0) {
    throw new Error("Select at least one image to upload.");
  }

  const formData = new FormData();
  formData.append("kind", input.kind);
  formData.append("sessionId", input.sessionId.trim() || "campaign");
  formData.append(
    "existingCount",
    String(Math.max(0, input.existingCount ?? 0)),
  );
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch("/api/upload-campaign-images", {
    method: "POST",
    body: formData,
  });

  const data = (await response.json()) as {
    productImages?: ProductImage[];
    creativeReferences?: CreativeReferenceImage[];
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  return {
    productImages: data.productImages
      ? finalizeProductImages(data.productImages)
      : undefined,
    creativeReferences: data.creativeReferences
      ? finalizeCreativeReferences(data.creativeReferences)
      : undefined,
  };
}

export async function analyzeUploadedProductGroups(input: {
  images: ProductImage[];
  apiKey?: string;
  geminiApiKey?: string;
  productUrl?: string;
  productDetection?: ProductDetectionMode;
}): Promise<ProductGroupDetectionResult> {
  const response = await fetch("/api/analyze-product-groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as ProductGroupDetectionResult & {
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  return data;
}
