import type { ProductImage, ProductImageRole } from "@/lib/productMemory";

export const PRODUCT_IMAGE_ROLES: ProductImageRole[] = [
  "front",
  "angle",
  "detail",
  "lifestyle",
];

const ROLE_PRIORITY: Record<ProductImageRole, number> = {
  front: 1,
  angle: 2,
  detail: 3,
  lifestyle: 4,
};

export function finalizeProductImages(images: ProductImage[]): ProductImage[] {
  if (images.length === 0) return [];

  const sorted = [...images].sort((a, b) => b.score - a.score);
  let primaryAssigned = false;

  const normalized = sorted.map((image, index) => {
    const enabled = image.enabled !== false;
    let isPrimary = image.isPrimary === true;

    if (!primaryAssigned && enabled) {
      if (isPrimary || index === 0) {
        isPrimary = true;
        primaryAssigned = true;
      }
    } else {
      isPrimary = false;
    }

    return {
      ...image,
      enabled,
      isPrimary,
    };
  });

  if (!primaryAssigned) {
    const firstEnabledIndex = normalized.findIndex((image) => image.enabled);
    if (firstEnabledIndex >= 0) {
      normalized[firstEnabledIndex] = {
        ...normalized[firstEnabledIndex],
        isPrimary: true,
      };
    }
  }

  return normalized;
}

export function getSourceOfTruthImages(images: ProductImage[]): ProductImage[] {
  return finalizeProductImages(images)
    .filter((image) => image.enabled !== false)
    .sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;

      const roleDiff = ROLE_PRIORITY[a.role] - ROLE_PRIORITY[b.role];
      if (roleDiff !== 0) return roleDiff;

      return b.score - a.score;
    });
}

export function setPrimaryProductImage(
  images: ProductImage[],
  imageId: string,
): ProductImage[] {
  return finalizeProductImages(
    images.map((image) => ({
      ...image,
      isPrimary: image.id === imageId,
      enabled: image.id === imageId ? true : image.enabled,
    })),
  );
}

export function setProductImageRole(
  images: ProductImage[],
  imageId: string,
  role: ProductImageRole,
): ProductImage[] {
  return finalizeProductImages(
    images.map((image) =>
      image.id === imageId ? { ...image, role } : image,
    ),
  );
}

export function toggleProductImageEnabled(
  images: ProductImage[],
  imageId: string,
): ProductImage[] {
  const target = images.find((image) => image.id === imageId);
  if (!target) return finalizeProductImages(images);

  const nextEnabled = target.enabled === false;

  return finalizeProductImages(
    images.map((image) =>
      image.id === imageId ? { ...image, enabled: nextEnabled } : image,
    ),
  );
}

export function buildProductImageReferencePrompt(
  images: ProductImage[],
): string {
  const prioritized = getSourceOfTruthImages(images).slice(0, 3);
  if (prioritized.length === 0) return "";

  const labels = prioritized.map((image) => {
    if (image.isPrimary) return "primary reference image";
    if (image.role === "front") return "front reference image";
    if (image.role === "angle") return "angle reference image";
    return `${image.role} reference image`;
  });

  return `Reference priority: ${labels.join(", then ")}. Supplied product images are the sole authority for product geometry AND surface finish — materials, gloss, texture, gemstone appearance, and pearl luster must come from these images only, never from creative references.`;
}
