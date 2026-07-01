import type { GenerateImagesInput } from "@/lib/providers/types";

export function resolveReferenceImageDataUrls(
  input: GenerateImagesInput,
): string[] {
  const productRefs = input.productReferenceImageDataUrls?.filter(Boolean) ?? [];
  const creativeRefs =
    input.creativeReferenceImageDataUrls?.filter(Boolean) ?? [];

  if (productRefs.length > 0 || creativeRefs.length > 0) {
    return [...productRefs, ...creativeRefs];
  }

  return input.referenceImageDataUrls?.filter(Boolean) ?? [];
}

export function countReferenceImages(input: GenerateImagesInput): {
  product: number;
  creative: number;
  total: number;
} {
  const product = input.productReferenceImageDataUrls?.length ?? 0;
  const creative = input.creativeReferenceImageDataUrls?.length ?? 0;
  if (product > 0 || creative > 0) {
    return { product, creative, total: product + creative };
  }
  const legacy = input.referenceImageDataUrls?.length ?? 0;
  return { product: legacy, creative: 0, total: legacy };
}
