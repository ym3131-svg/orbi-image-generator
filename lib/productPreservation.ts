import type { ProductVisualDna } from "@/lib/productVisualDna";
import { hasProductVisualDna } from "@/lib/productVisualDna";

export const PRODUCT_PRESERVATION_SAFETY_THRESHOLD = 75;

export type LockedProductAttributes = {
  silhouette: string;
  materials: string;
  colors: string;
  construction: string;
  proportions: string;
};

export type ProductPreservationStatus = {
  preserved: boolean;
  safetyScore: number;
  label: string;
  detail: string;
};

export type ProductPreservationWorkflowStep = {
  id: string;
  label: string;
  description: string;
};

export const PRODUCT_PRESERVATION_WORKFLOW: ProductPreservationWorkflowStep[] = [
  {
    id: "master-asset",
    label: "Master product asset",
    description:
      "The primary source image becomes the locked product — never redrawn.",
  },
  {
    id: "background-removal",
    label: "Background removed",
    description: "Product cutout extracted for pixel-accurate compositing.",
  },
  {
    id: "lock-attributes",
    label: "Attributes locked",
    description:
      "Silhouette, materials, colors, construction, and proportions are fixed.",
  },
  {
    id: "scene-only",
    label: "Scene generated",
    description:
      "AI creates only environment, lighting, shadows, reflections, and composition.",
  },
  {
    id: "composite",
    label: "Product composited",
    description:
      "The preserved cutout is photographed into the scene — not regenerated.",
  },
];

export function buildLockedProductAttributes(
  productVisualDna: ProductVisualDna | null | undefined,
): LockedProductAttributes {
  if (!productVisualDna || !hasProductVisualDna(productVisualDna)) {
    return {
      silhouette: "",
      materials: "",
      colors: "",
      construction: "",
      proportions: "",
    };
  }

  return {
    silhouette: productVisualDna.silhouette.trim(),
    materials: productVisualDna.materials.trim(),
    colors: productVisualDna.colors.trim(),
    construction: productVisualDna.construction.trim(),
    proportions: productVisualDna.proportions.trim(),
  };
}

export function lockedAttributesSummary(
  locked: LockedProductAttributes,
): string[] {
  return [
    locked.silhouette && `Silhouette: ${locked.silhouette}`,
    locked.materials && `Materials: ${locked.materials}`,
    locked.colors && `Colors: ${locked.colors}`,
    locked.construction && `Construction: ${locked.construction}`,
    locked.proportions && `Proportions: ${locked.proportions}`,
  ].filter((line): line is string => Boolean(line));
}

export function hasLockedProductAttributes(
  locked: LockedProductAttributes | null | undefined,
): boolean {
  if (!locked) return false;
  return Boolean(
    locked.silhouette ||
      locked.materials ||
      locked.colors ||
      locked.construction ||
      locked.proportions,
  );
}

export function isProductPreservationSafe(safetyScore: number): boolean {
  return safetyScore >= PRODUCT_PRESERVATION_SAFETY_THRESHOLD;
}

export function buildProductPreservationStatus(
  safetyScore: number,
): ProductPreservationStatus {
  const preserved = isProductPreservationSafe(safetyScore);

  return {
    preserved,
    safetyScore,
    label: preserved ? "✓ Product preserved" : "✗ Product altered",
    detail: preserved
      ? "Pixel-accurate product compositing verified."
      : "Safety check detected product drift — scene will be regenerated.",
  };
}

export function normalizeLockedProductAttributes(
  value: unknown,
): LockedProductAttributes | undefined {
  if (!value || typeof value !== "object") return undefined;

  const locked = value as Partial<LockedProductAttributes>;

  return {
    silhouette:
      typeof locked.silhouette === "string" ? locked.silhouette.trim() : "",
    materials:
      typeof locked.materials === "string" ? locked.materials.trim() : "",
    colors: typeof locked.colors === "string" ? locked.colors.trim() : "",
    construction:
      typeof locked.construction === "string" ? locked.construction.trim() : "",
    proportions:
      typeof locked.proportions === "string" ? locked.proportions.trim() : "",
  };
}

export type ProductPreservationRecord = {
  preserved: boolean;
  safetyScore: number;
};

export function normalizeProductPreservation(value: unknown):
  | ProductPreservationRecord
  | undefined {
  if (!value || typeof value !== "object") return undefined;

  const record = value as { preserved?: boolean; safetyScore?: number };
  if (typeof record.safetyScore !== "number") return undefined;

  return {
    preserved:
      typeof record.preserved === "boolean"
        ? record.preserved
        : isProductPreservationSafe(record.safetyScore),
    safetyScore: Math.max(0, Math.min(100, Math.round(record.safetyScore))),
  };
}

export function toProductPreservationRecord(
  safetyScore: number,
): ProductPreservationRecord {
  const status = buildProductPreservationStatus(safetyScore);
  return {
    preserved: status.preserved,
    safetyScore: status.safetyScore,
  };
}

export const EXACT_PRODUCT_MODE_DESCRIPTION =
  "The AI photographs your product — it never redraws it. The primary source image is locked, background-removed, and composited into AI-generated scenes.";

export const EXACT_PRODUCT_SAFETY_CHECK_HINT =
  "Product Match scoring is a safety check only — verifying the composited product was not altered.";
