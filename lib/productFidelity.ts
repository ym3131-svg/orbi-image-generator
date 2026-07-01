import type { ProductFidelity } from "@/lib/productMemory";
import { DEFAULT_PRODUCT_FIDELITY } from "@/lib/productMemory";

export const PRODUCT_FIDELITY_OPTIONS: {
  value: ProductFidelity;
  label: string;
  description: string;
}[] = [
  {
    value: "photography",
    label: "Product Photography",
    description:
      "Generate a real photograph of the product using reference images.",
  },
  {
    value: "preservation",
    label: "Product Preservation",
    description:
      "Lock a cutout and composite it into AI-generated scenes unchanged.",
  },
  {
    value: "flexible",
    label: "Flexible",
    description: "Allow more creative variation while keeping product identity.",
  },
];

export function isPhotographyMode(
  fidelity: ProductFidelity | undefined,
): boolean {
  return (fidelity ?? DEFAULT_PRODUCT_FIDELITY) === "photography";
}

export function isPreservationMode(
  fidelity: ProductFidelity | undefined,
): boolean {
  return (fidelity ?? DEFAULT_PRODUCT_FIDELITY) === "preservation";
}

export function isFlexibleMode(fidelity: ProductFidelity | undefined): boolean {
  return (fidelity ?? DEFAULT_PRODUCT_FIDELITY) === "flexible";
}

/** @deprecated Use isPreservationMode */
export function isExactProductMode(
  fidelity: ProductFidelity | undefined,
): boolean {
  return isPreservationMode(fidelity);
}

export const PRODUCT_FIDELITY_FIELD_HINT =
  "Product Photography generates real photos from reference images. Product Preservation composites an unchanged cutout. Flexible allows more creative variation.";
