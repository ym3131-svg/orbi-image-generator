import type { ProductGroup } from "@/lib/productGroups";
import type { ProductImage } from "@/lib/productMemory";

export type CampaignProductImportMode = "replace" | "add";

export function hasExistingCampaignProducts(input: {
  productImages: ProductImage[];
  productGroups: ProductGroup[];
  importedProductUrls?: string[];
}): boolean {
  return (
    input.productImages.length > 0 ||
    input.productGroups.length > 0 ||
    (input.importedProductUrls?.length ?? 0) > 0
  );
}

export function mergeImportedProductUrls(
  existing: string[],
  url: string,
  mode: CampaignProductImportMode,
): string[] {
  const normalized = url.trim();
  if (!normalized) return mode === "replace" ? [] : existing;

  if (mode === "replace") {
    return [normalized];
  }

  return [...existing.filter((entry) => entry !== normalized), normalized];
}

export function buildImportedProductImages(input: {
  mode: CampaignProductImportMode;
  existingImages: ProductImage[];
  importedImages: ProductImage[];
  maxImages: number;
}): ProductImage[] {
  const combined =
    input.mode === "replace"
      ? input.importedImages
      : [...input.existingImages, ...input.importedImages];

  return combined.slice(0, input.maxImages);
}
