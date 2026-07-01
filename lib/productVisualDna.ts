import {
  EMPTY_PRODUCT_SURFACE_DNA,
  normalizeProductSurfaceDna,
  type ProductSurfaceDna,
} from "@/lib/productSurfaceDna";

export type { ProductSurfaceDna };

export type ProductVisualDna = {
  category: string;
  silhouette: string;
  proportions: string;
  construction: string;
  materials: string;
  finishes: string;
  colors: string;
  distinguishingFeatures: string;
  surfaceDna: ProductSurfaceDna;
  sourceImageUrls: string[];
  analyzedAt: number | null;
};

export const EMPTY_PRODUCT_VISUAL_DNA: ProductVisualDna = {
  category: "",
  silhouette: "",
  proportions: "",
  construction: "",
  materials: "",
  finishes: "",
  colors: "",
  distinguishingFeatures: "",
  surfaceDna: { ...EMPTY_PRODUCT_SURFACE_DNA },
  sourceImageUrls: [],
  analyzedAt: null,
};

export const PRODUCT_VISION_MODEL = "gpt-4.1";

export const PRODUCT_VISUAL_DNA_FIELDS: {
  key: keyof Omit<
    ProductVisualDna,
    "sourceImageUrls" | "analyzedAt" | "surfaceDna"
  >;
  label: string;
}[] = [
  { key: "category", label: "Category" },
  { key: "silhouette", label: "Silhouette" },
  { key: "proportions", label: "Proportions" },
  { key: "construction", label: "Construction" },
  { key: "materials", label: "Materials" },
  { key: "finishes", label: "Finishes" },
  { key: "colors", label: "Colors" },
  { key: "distinguishingFeatures", label: "Distinguishing Features" },
];

export function hasProductVisualDna(
  visualDna: ProductVisualDna | null | undefined,
): boolean {
  if (!visualDna) return false;

  return PRODUCT_VISUAL_DNA_FIELDS.some(({ key }) =>
    Boolean(visualDna[key].trim()),
  );
}

export function normalizeProductVisualDna(
  value: unknown,
): ProductVisualDna {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_PRODUCT_VISUAL_DNA };
  }

  const dna = value as Partial<ProductVisualDna>;

  return {
    category: typeof dna.category === "string" ? dna.category : "",
    silhouette:
      typeof dna.silhouette === "string" ? dna.silhouette : "",
    proportions:
      typeof dna.proportions === "string" ? dna.proportions : "",
    construction:
      typeof dna.construction === "string" ? dna.construction : "",
    materials: typeof dna.materials === "string" ? dna.materials : "",
    finishes: typeof dna.finishes === "string" ? dna.finishes : "",
    colors: typeof dna.colors === "string" ? dna.colors : "",
    distinguishingFeatures:
      typeof dna.distinguishingFeatures === "string"
        ? dna.distinguishingFeatures
        : "",
    surfaceDna: normalizeProductSurfaceDna(dna.surfaceDna),
    sourceImageUrls: Array.isArray(dna.sourceImageUrls)
      ? dna.sourceImageUrls.filter(
          (url): url is string => typeof url === "string" && url.trim().length > 0,
        )
      : [],
    analyzedAt:
      typeof dna.analyzedAt === "number" ? dna.analyzedAt : null,
  };
}

export function buildProductVisualDnaSubject(
  productName: string,
  visualDna: ProductVisualDna,
): string {
  const parts = [
    productName.trim(),
    visualDna.silhouette.trim() &&
      `${visualDna.silhouette.trim()} silhouette`,
    visualDna.proportions.trim(),
    visualDna.construction.trim(),
    visualDna.distinguishingFeatures.trim(),
  ].filter(Boolean);

  return parts.join(", ");
}

export function buildProductVisualDnaPromptCues(
  visualDna: ProductVisualDna,
): {
  subject: string;
  materials: string;
  colors: string;
} {
  return {
    subject: [
      visualDna.silhouette.trim(),
      visualDna.proportions.trim(),
      visualDna.construction.trim(),
      visualDna.distinguishingFeatures.trim(),
    ]
      .filter(Boolean)
      .join("; "),
    materials: visualDna.materials.trim(),
    colors: visualDna.colors.trim(),
  };
}
