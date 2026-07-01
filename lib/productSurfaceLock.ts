import type { ProductSurfaceDna } from "@/lib/productSurfaceDna";
import {
  formatProductSurfaceDnaLines,
  hasProductSurfaceDna,
} from "@/lib/productSurfaceDna";

const SURFACE_PRESERVE_KEYWORD =
  /gloss|finish|texture|metal|pearl|gem|luster|specular|reflect|polish|matte|satin|patina|oxid|transluc|nacre|surface|material|stone|bead|chain|enamel/i;

export type ProductSurfaceLockInput = {
  productLabel?: string;
  surfaceDna?: ProductSurfaceDna | null;
  preserveFeatures?: string[];
  finishes?: string;
};

export function filterSurfacePreserveFeatures(features: string[]): string[] {
  return [...new Set(features.map((feature) => feature.trim()).filter(Boolean))]
    .filter((feature) => SURFACE_PRESERVE_KEYWORD.test(feature))
    .slice(0, 10);
}

export function buildProductSurfaceLockBlock(
  input: ProductSurfaceLockInput = {},
): string {
  const productLabel = input.productLabel?.trim();
  const surfaceLines =
    input.surfaceDna && hasProductSurfaceDna(input.surfaceDna)
      ? formatProductSurfaceDnaLines(input.surfaceDna)
      : [];
  const finishLine = input.finishes?.trim() ?? "";
  const preserveLines = filterSurfacePreserveFeatures(input.preserveFeatures ?? []);

  const lines = [
    "PRODUCT SURFACE LOCK (absolute priority — overrides reference material cues):",
    "",
    productLabel
      ? `The supplied product images show the real manufactured "${productLabel}". Photograph that exact object — do not recreate, reinterpret, stylize, or redesign it.`
      : "The supplied product images show a real manufactured object. Photograph that exact object — do not recreate, reinterpret, stylize, or redesign it.",
    "",
    "Locked from supplied product images (never from creative references):",
    "- materials and metal type",
    "- gloss level and surface finish",
    "- reflectivity and specular character",
    "- gemstone color, cut appearance, and specularity",
    "- pearl luster, translucency, and nacre",
    "- texture, micro-detail, and patina",
    "",
    "Variation may affect ONLY:",
    "- camera angle, distance, and composition",
    "- lighting direction, mood, and scene shadows",
    "- environment, backdrop, styling, and atmosphere",
    "",
    "Do NOT borrow material finish, gloss, gemstone appearance, pearl luster, texture, or surface reflectivity from creative reference images.",
    "Scene lighting may illuminate the product — but the product's surface identity must match the supplied product images exactly.",
    "The exact same product appears in every image. Only the photography changes.",
  ];

  if (surfaceLines.length > 0) {
    lines.push("", "Analyzed surface identity from product images:", ...surfaceLines.map((line) => `- ${line}`));
  }

  if (finishLine) {
    lines.push("", `- Surface finish: ${finishLine}`);
  }

  if (preserveLines.length > 0) {
    lines.push(
      "",
      "Surface traits that must never change:",
      ...preserveLines.map((feature) => `- ${feature}`),
    );
  }

  return lines.join("\n");
}

export const PRODUCT_SURFACE_LOCK_SUMMARY =
  "Photograph the supplied product — never recreate it. Lock materials, gloss, reflectivity, gemstone appearance, pearl luster, texture, and surface finish from product images only.";
