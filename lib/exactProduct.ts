import type { ProductImage, ProductMemory } from "@/lib/productMemory";
import { hasProductMemory } from "@/lib/productMemory";
import { getSourceOfTruthImages } from "@/lib/productImageAssets";
import {
  buildLockedProductAttributes,
  normalizeLockedProductAttributes,
  type LockedProductAttributes,
} from "@/lib/productPreservation";
import { hasProductVisualDna, type ProductVisualDna } from "@/lib/productVisualDna";

export type ExactProductAsset = {
  primaryImageId: string;
  sourcePath: string;
  cutoutPath: string;
  preparedAt: number;
  masterAssetPath: string;
  lockedAttributes: LockedProductAttributes;
};

export const EMPTY_EXACT_PRODUCT_ASSET: ExactProductAsset = {
  primaryImageId: "",
  sourcePath: "",
  cutoutPath: "",
  preparedAt: 0,
  masterAssetPath: "",
  lockedAttributes: buildLockedProductAttributes(null),
};

export function getPrimaryProductImage(
  images: ProductImage[],
): ProductImage | null {
  const prioritized = getSourceOfTruthImages(images);
  return prioritized[0] ?? null;
}

export function normalizeExactProductAsset(value: unknown): ExactProductAsset {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_EXACT_PRODUCT_ASSET };
  }

  const asset = value as Partial<ExactProductAsset>;

  return {
    primaryImageId:
      typeof asset.primaryImageId === "string" ? asset.primaryImageId : "",
    sourcePath: typeof asset.sourcePath === "string" ? asset.sourcePath : "",
    cutoutPath: typeof asset.cutoutPath === "string" ? asset.cutoutPath : "",
    preparedAt:
      typeof asset.preparedAt === "number" ? asset.preparedAt : 0,
    masterAssetPath:
      typeof asset.masterAssetPath === "string" && asset.masterAssetPath.trim()
        ? asset.masterAssetPath.trim()
        : typeof asset.sourcePath === "string"
          ? asset.sourcePath
          : "",
    lockedAttributes:
      normalizeLockedProductAttributes(asset.lockedAttributes) ??
      buildLockedProductAttributes(null),
  };
}

export function hasExactProductAsset(
  asset: ExactProductAsset | null | undefined,
): boolean {
  return Boolean(asset?.cutoutPath?.trim() && asset.preparedAt > 0);
}

export function exactProductAssetIsCurrent(
  asset: ExactProductAsset | null | undefined,
  primaryImage: ProductImage | null,
): boolean {
  if (!asset || !primaryImage) return false;
  return (
    asset.primaryImageId === primaryImage.id &&
    asset.sourcePath === (primaryImage.localPath || primaryImage.url)
  );
}

export async function prepareExactProductAsset(input: {
  productUrl: string;
  productId?: string;
  productImages: ProductImage[];
  productVisualDna?: ProductVisualDna | null;
  exactProductAsset?: ExactProductAsset;
}): Promise<ExactProductAsset> {
  const response = await fetch("/api/prepare-exact-product", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as {
    exactProductAsset?: ExactProductAsset;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Exact Product preparation failed (${response.status}).`);
  }

  if (!data.exactProductAsset) {
    throw new Error("Exact Product preparation completed without asset data.");
  }

  return data.exactProductAsset;
}

export const EXACT_PRODUCT_CUTOUT_FILENAME = "exact-product-cutout.png";

export type ExactProductPromptProduct = {
  name: string;
  productDescription: string;
  materials: string;
  visualDetails: string;
  themes: string;
  avoidKeywords: string;
  productVisualDna?: ProductVisualDna | null;
  productMemory?: ProductMemory | null;
  productImages?: ProductImage[];
};

export type ExactProductValidationInput = {
  productUrl?: string;
  productImages?: ProductImage[];
  productMemory?: ProductMemory | null;
  productVisualDna?: ProductVisualDna | null;
};

export function validateExactProductRequirements(
  input: ExactProductValidationInput,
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

export function logExactProductDebug(
  product: ExactProductPromptProduct,
  activeProduct: unknown,
): void {
  console.log("Selected product:", product);
  console.log("productImages:", product.productImages?.length);
  console.log("productMemory:", !!product.productMemory);
  console.log("productVisualDna:", !!product.productVisualDna);
  console.log("localStorage product:", activeProduct);
}
