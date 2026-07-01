import { getSourceOfTruthImages } from "@/lib/productImageAssets";
import { hasProductMemory, type ProductImage, type ProductMemory } from "@/lib/productMemory";
import { hasProductVisualDna, type ProductVisualDna } from "@/lib/productVisualDna";

export const MIN_PHOTOGRAPHY_REFERENCES = 4;
export const MAX_PHOTOGRAPHY_REFERENCES = 8;

export type ProductPhotographyValidationInput = {
  productImages?: ProductImage[];
  productMemory?: ProductMemory | null;
  productVisualDna?: ProductVisualDna | null;
};

export function validatePhotographyRequirements(
  input: ProductPhotographyValidationInput,
): string | null {
  if (!input.productImages || input.productImages.length === 0) {
    return "Missing productImages";
  }

  if (!hasProductMemory(input.productMemory)) {
    return "Missing productMemory";
  }

  if (!hasProductVisualDna(input.productVisualDna)) {
    return "Missing productVisualDna";
  }

  if (getSourceOfTruthImages(input.productImages).length === 0) {
    return "No enabled source images";
  }

  return null;
}

export function photographyReferenceWarning(
  enabledCount: number,
): string | null {
  if (enabledCount >= MIN_PHOTOGRAPHY_REFERENCES) return null;
  return `Product Photography works best with ${MIN_PHOTOGRAPHY_REFERENCES}–8 reference images (${enabledCount} enabled).`;
}
