export type ProductSurfaceDna = {
  metalType: string;
  glossLevel: string;
  translucency: string;
  pearlLuster: string;
  gemstoneSpecularity: string;
  reflectiveMaterial: string;
};

export const EMPTY_PRODUCT_SURFACE_DNA: ProductSurfaceDna = {
  metalType: "",
  glossLevel: "",
  translucency: "",
  pearlLuster: "",
  gemstoneSpecularity: "",
  reflectiveMaterial: "",
};

export const PRODUCT_SURFACE_DNA_FIELDS: {
  key: keyof ProductSurfaceDna;
  label: string;
}[] = [
  { key: "metalType", label: "Metal type" },
  { key: "glossLevel", label: "Gloss level" },
  { key: "translucency", label: "Translucency" },
  { key: "pearlLuster", label: "Pearl luster" },
  { key: "gemstoneSpecularity", label: "Gemstone specularity" },
  { key: "reflectiveMaterial", label: "Reflective material" },
];

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeProductSurfaceDna(value: unknown): ProductSurfaceDna {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<ProductSurfaceDna>)
      : {};

  return {
    metalType: readString(payload.metalType),
    glossLevel: readString(payload.glossLevel),
    translucency: readString(payload.translucency),
    pearlLuster: readString(payload.pearlLuster),
    gemstoneSpecularity: readString(payload.gemstoneSpecularity),
    reflectiveMaterial: readString(payload.reflectiveMaterial),
  };
}

export function hasProductSurfaceDna(
  dna: ProductSurfaceDna | null | undefined,
): boolean {
  if (!dna) return false;
  return PRODUCT_SURFACE_DNA_FIELDS.some((field) => dna[field.key].trim());
}

export function hasReflectiveProductSurface(
  dna: ProductSurfaceDna | null | undefined,
): boolean {
  if (!hasProductSurfaceDna(dna)) return false;

  const reflective = dna!.reflectiveMaterial.toLowerCase();
  if (
    reflective &&
    !reflective.includes("matte") &&
    !reflective.includes("none") &&
    reflective !== "no"
  ) {
    return true;
  }

  return [
    dna!.metalType,
    dna!.pearlLuster,
    dna!.gemstoneSpecularity,
    dna!.glossLevel,
  ].some((value) => {
    const lower = value.toLowerCase();
    return (
      lower.includes("silver") ||
      lower.includes("gold") ||
      lower.includes("metal") ||
      lower.includes("pearl") ||
      lower.includes("gem") ||
      lower.includes("glass") ||
      lower.includes("polish") ||
      lower.includes("gloss") ||
      lower.includes("mirror") ||
      lower.includes("reflective")
    );
  });
}

export function formatProductSurfaceDnaLines(dna: ProductSurfaceDna): string[] {
  return PRODUCT_SURFACE_DNA_FIELDS.filter((field) =>
    dna[field.key].trim(),
  ).map((field) => `${field.label}: ${dna[field.key].trim()}`);
}

export function buildProductSurfaceIntegrationPrompt(
  dna: ProductSurfaceDna,
): string {
  const lines = formatProductSurfaceDnaLines(dna);
  if (lines.length === 0) return "";

  return [
    "PRODUCT SURFACE LOCK (from analyzed product images):",
    ...lines.map((line) => `- ${line}`),
    "",
    "These surface traits are locked — do not adapt them from creative references.",
  ].join("\n");
}
