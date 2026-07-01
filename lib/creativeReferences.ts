export type CreativeReferenceSource = "upload" | "brand-import";

export type CreativeReferenceImage = {
  id: string;
  url: string;
  localPath?: string;
  label?: string;
  source?: CreativeReferenceSource;
};

export function tagBrandImportImages(
  images: CreativeReferenceImage[],
): CreativeReferenceImage[] {
  return images.map((image) => ({
    ...image,
    source: "brand-import" as const,
  }));
}

export function mergeBrandImportCreativeReferences(
  existing: CreativeReferenceImage[],
  brandImages: CreativeReferenceImage[],
): CreativeReferenceImage[] {
  const withoutBrand = existing.filter((image) => image.source !== "brand-import");
  return finalizeCreativeReferences([
    ...withoutBrand,
    ...tagBrandImportImages(brandImages),
  ]);
}

export const CREATIVE_REFERENCE_ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_CREATIVE_REFERENCES = 20;

export const CREATIVE_REFERENCE_INFLUENCES = [
  "lighting",
  "composition",
  "styling",
  "camera",
  "atmosphere",
  "color grading",
] as const;

export const CREATIVE_REFERENCE_NEVER_INFLUENCES = [
  "product shape",
  "materials",
  "dimensions",
  "details",
] as const;

export function finalizeCreativeReferences(
  images: CreativeReferenceImage[],
): CreativeReferenceImage[] {
  return images.slice(0, MAX_CREATIVE_REFERENCES);
}
