import type { ProductVisualDna } from "@/lib/productVisualDna";

export type ProductImageRole = "front" | "angle" | "detail" | "lifestyle";

export type ProductImage = {
  id: string;
  url: string;
  localPath?: string;
  score: number;
  role: ProductImageRole;
  enabled: boolean;
  isPrimary: boolean;
};

export type ProductMemory = {
  confidence: number;
  preserveFeatures: string[];
  analyzedAt: number;
};

export type ProductFidelity = "photography" | "preservation" | "flexible";

export const DEFAULT_PRODUCT_FIDELITY: ProductFidelity = "photography";

export const EMPTY_PRODUCT_MEMORY: ProductMemory = {
  confidence: 0,
  preserveFeatures: [],
  analyzedAt: 0,
};

import {
  finalizeProductImages,
  getSourceOfTruthImages,
} from "@/lib/productImageAssets";

export function productSlugFromUrl(productUrl: string, fallback = "product"): string {
  try {
    const pathname = new URL(productUrl.trim()).pathname;
    const slug = pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug && slug.length > 1 ? slug : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeProductImage(value: unknown): ProductImage | null {
  if (!value || typeof value !== "object") return null;
  const image = value as Partial<ProductImage>;
  if (typeof image.id !== "string" || typeof image.url !== "string") return null;

  const roles: ProductImageRole[] = ["front", "angle", "detail", "lifestyle"];
  const role = roles.includes(image.role as ProductImageRole)
    ? (image.role as ProductImageRole)
    : "front";

  return {
    id: image.id,
    url: image.url,
    localPath:
      typeof image.localPath === "string" ? image.localPath : undefined,
    score: typeof image.score === "number" ? image.score : 0,
    role,
    enabled: image.enabled !== false,
    isPrimary: image.isPrimary === true,
  };
}

export function normalizeProductImages(value: unknown): ProductImage[] {
  if (!Array.isArray(value)) return [];
  return finalizeProductImages(
    value
      .map(normalizeProductImage)
      .filter((image): image is ProductImage => image !== null),
  );
}

export { getSourceOfTruthImages } from "@/lib/productImageAssets";

export function normalizeProductMemory(value: unknown): ProductMemory {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_PRODUCT_MEMORY };
  }

  const memory = value as Partial<ProductMemory>;

  return {
    confidence:
      typeof memory.confidence === "number"
        ? Math.max(0, Math.min(100, Math.round(memory.confidence)))
        : 0,
    preserveFeatures: Array.isArray(memory.preserveFeatures)
      ? memory.preserveFeatures.filter(
          (feature): feature is string =>
            typeof feature === "string" && feature.trim().length > 0,
        )
      : [],
    analyzedAt:
      typeof memory.analyzedAt === "number" ? memory.analyzedAt : 0,
  };
}

export function hasProductMemory(
  memory: ProductMemory | null | undefined,
): boolean {
  if (!memory) return false;
  return memory.analyzedAt > 0 && memory.preserveFeatures.length > 0;
}

export function hasDownloadedProductImages(
  images: ProductImage[] | undefined,
): boolean {
  return Boolean(images?.some((image) => image.localPath));
}

export function productImageDisplaySrc(image: ProductImage): string {
  return image.localPath || image.url;
}

export function formatLastAnalyzed(isoOrTimestamp?: string | number | null): string {
  if (!isoOrTimestamp) return "";
  const date =
    typeof isoOrTimestamp === "string"
      ? new Date(isoOrTimestamp)
      : new Date(isoOrTimestamp);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function buildPreserveFeatures(
  visualDna: ProductVisualDna,
  extras: string[] = [],
): string[] {
  const features = [
    visualDna.silhouette,
    visualDna.proportions,
    visualDna.construction,
    visualDna.materials,
    visualDna.colors,
    visualDna.distinguishingFeatures,
    visualDna.finishes,
    visualDna.category,
    ...extras,
  ]
    .flatMap((value) =>
      (value ?? "")
        .split(/[,;]+/)
        .map((part) => part.trim())
        .filter(Boolean),
    );

  return [...new Set(features)];
}

export function normalizeProductFidelity(value: unknown): ProductFidelity {
  if (
    value === "photography" ||
    value === "preservation" ||
    value === "flexible"
  ) {
    return value;
  }
  if (value === "exact") return "preservation";
  if (value === "balanced") return "photography";
  return DEFAULT_PRODUCT_FIDELITY;
}

export function productMemoryStatus(product: {
  productImages?: ProductImage[];
  productVisualDna?: ProductVisualDna;
  productMemory?: ProductMemory;
}): {
  imagesDownloaded: boolean;
  visualDnaAnalyzed: boolean;
  memoryCreated: boolean;
} {
  return {
    imagesDownloaded: hasDownloadedProductImages(product.productImages),
    visualDnaAnalyzed: Boolean(product.productVisualDna?.analyzedAt),
    memoryCreated: hasProductMemory(product.productMemory),
  };
}

export function productNeedsImageAnalysis(product: {
  productImages?: ProductImage[];
  productMemory?: ProductMemory | null;
  productVisualDna?: ProductVisualDna | null;
}): boolean {
  if ((product.productImages?.length ?? 0) > 0) {
    return false;
  }

  return (
    hasProductMemory(product.productMemory) ||
    Boolean(product.productVisualDna?.analyzedAt)
  );
}

export const STEP_REQUIRED_LABEL = "STEP REQUIRED";

export const PRODUCT_IMAGES_MISSING_WARNING =
  "Add a live product URL or upload images manually before using Product Photography or Product Preservation.";

export const NO_GALLERY_IMAGES_MESSAGE =
  "No product gallery images found. Try the live product page URL or upload product images manually.";
