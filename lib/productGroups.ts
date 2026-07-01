import type { ProductImage, ProductMemory } from "@/lib/productMemory";
import { EMPTY_PRODUCT_MEMORY } from "@/lib/productMemory";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import { EMPTY_PRODUCT_VISUAL_DNA } from "@/lib/productVisualDna";

export type ProductGroup = {
  id: string;
  label: string;
  images: ProductImage[];
  productVisualDna: ProductVisualDna;
  productMemory: ProductMemory;
  confidence: number;
};

export type ProductDetectionStatus =
  | "success"
  | "one-product-mode"
  | "failed";

export type ProductGroupDetectionResult = {
  groups: ProductGroup[];
  campaignType: "product-campaign" | "collection-campaign";
  detectionStatus: ProductDetectionStatus;
  detectionMessage?: string;
};

export function detectCampaignTypeFromGroups(
  groups: ProductGroup[],
): "product-campaign" | "collection-campaign" {
  return groups.length >= 2 ? "collection-campaign" : "product-campaign";
}

export function createFallbackProductGroup(
  images: ProductImage[],
  label = "Product 1",
): ProductGroup {
  return {
    id: `group-${Date.now()}`,
    label,
    images,
    productVisualDna: { ...EMPTY_PRODUCT_VISUAL_DNA },
    productMemory: { ...EMPTY_PRODUCT_MEMORY },
    confidence: 0,
  };
}
