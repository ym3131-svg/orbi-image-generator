import {
  EMPTY_REFERENCE_LIGHTING_DNA,
  hasReferenceLightingDna,
  normalizeReferenceLightingDna,
  type ReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import {
  EMPTY_REFERENCE_REFLECTION_DNA,
  hasReferenceReflectionDna,
  normalizeReferenceReflectionDna,
  type ReferenceReflectionDna,
} from "@/lib/referenceReflectionDna";
import {
  EMPTY_REFERENCE_CAMERA_DNA,
  hasReferenceCameraDna,
  normalizeReferenceCameraDna,
  type ReferenceCameraDna,
} from "@/lib/referenceCameraDna";
import {
  EMPTY_REFERENCE_COLOR_DNA,
  hasReferenceColorDna,
  type ReferenceColorDna,
} from "@/lib/referenceColorDna";
import type { VariationColorPalette } from "@/lib/variationColorPalette";
import {
  ensureVariationColorPalettes,
  normalizeVariationColorPalettes,
  resolveReferenceColorDna,
} from "@/lib/variationColorPalette";

export type ReferenceDna = {
  composition: string;
  cameraDistance: string;
  productScale: string;
  referenceProductOccupancy: number;
  lighting: string;
  environment: string;
  styling: string;
  colorPalette: string;
  depthOfField: string;
  propUsage: string;
  lightingDna: ReferenceLightingDna;
  reflectionDna: ReferenceReflectionDna;
  cameraDna: ReferenceCameraDna;
  colorDna: ReferenceColorDna;
  variationColorPalettes: VariationColorPalette[];
  analyzedAt: number;
  confidence: number;
  sourceImageCount: number;
};

export const EMPTY_REFERENCE_DNA: ReferenceDna = {
  composition: "",
  cameraDistance: "",
  productScale: "",
  referenceProductOccupancy: 0,
  lighting: "",
  environment: "",
  styling: "",
  colorPalette: "",
  depthOfField: "",
  propUsage: "",
  lightingDna: { ...EMPTY_REFERENCE_LIGHTING_DNA },
  reflectionDna: { ...EMPTY_REFERENCE_REFLECTION_DNA },
  cameraDna: { ...EMPTY_REFERENCE_CAMERA_DNA },
  colorDna: { ...EMPTY_REFERENCE_COLOR_DNA },
  variationColorPalettes: [],
  analyzedAt: 0,
  confidence: 0,
  sourceImageCount: 0,
};

export function hasReferenceDna(dna: ReferenceDna | null | undefined): boolean {
  if (!dna) return false;
  return (
    dna.analyzedAt > 0 &&
    (dna.composition.trim().length > 0 ||
      dna.lighting.trim().length > 0 ||
      dna.environment.trim().length > 0 ||
      dna.referenceProductOccupancy > 0 ||
      hasReferenceLightingDna(dna.lightingDna) ||
      hasReferenceReflectionDna(dna.reflectionDna) ||
      hasReferenceCameraDna(dna.cameraDna) ||
      hasReferenceColorDna(dna.colorDna))
  );
}

export function normalizeReferenceProductOccupancy(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function referenceOccupancyTolerancePercent(occupancy: number): number {
  if (occupancy <= 0) return 8;
  if (occupancy <= 20) return 6;
  if (occupancy <= 40) return 10;
  return 12;
}

export function productScaleMatchStatus(input: {
  referenceOccupancy: number;
  generatedOccupancy: number;
}): "pass" | "fail" | "unknown" {
  const { referenceOccupancy, generatedOccupancy } = input;
  if (referenceOccupancy <= 0 || generatedOccupancy <= 0) return "unknown";

  const tolerance = referenceOccupancyTolerancePercent(referenceOccupancy);
  const delta = Math.abs(generatedOccupancy - referenceOccupancy);
  return delta <= tolerance ? "pass" : "fail";
}

export function formatReferenceDnaSummary(dna: ReferenceDna): string[] {
  const lines: string[] = [];
  if (dna.lighting.trim()) lines.push(`Lighting: ${dna.lighting.trim()}.`);
  if (dna.composition.trim()) {
    lines.push(`Composition: ${dna.composition.trim()}.`);
  }
  if (dna.cameraDistance.trim()) {
    lines.push(`Camera: ${dna.cameraDistance.trim()}.`);
  }
  if (dna.referenceProductOccupancy > 0) {
    lines.push(`Product scale: ${dna.referenceProductOccupancy}% of frame.`);
  }
  if (dna.environment.trim()) {
    lines.push(`Environment: ${dna.environment.trim()}.`);
  }
  if (dna.depthOfField.trim()) {
    lines.push(`Depth: ${dna.depthOfField.trim()}.`);
  }
  if (dna.styling.trim()) lines.push(`Styling: ${dna.styling.trim()}.`);
  if (dna.colorPalette.trim()) {
    lines.push(`Color palette: ${dna.colorPalette.trim()}.`);
  }
  if (dna.propUsage.trim()) lines.push(`Props: ${dna.propUsage.trim()}.`);
  return lines;
}

export function normalizeReferenceDna(value: unknown): ReferenceDna {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_REFERENCE_DNA };
  }

  const payload = value as Partial<ReferenceDna>;
  const colorPalette =
    typeof payload.colorPalette === "string" ? payload.colorPalette.trim() : "";
  const colorDna = resolveReferenceColorDna({
    colorDna: payload.colorDna,
    fallbackPalette: colorPalette,
  });
  const variationColorPalettes = ensureVariationColorPalettes({
    colorDna,
    fallbackPalette: colorPalette,
    existing: normalizeVariationColorPalettes(payload.variationColorPalettes),
  });

  return {
    ...EMPTY_REFERENCE_DNA,
    ...payload,
    colorPalette,
    colorDna,
    variationColorPalettes,
    lightingDna: normalizeReferenceLightingDna(payload.lightingDna),
    reflectionDna: normalizeReferenceReflectionDna(payload.reflectionDna),
    cameraDna: normalizeReferenceCameraDna(payload.cameraDna),
    referenceProductOccupancy: normalizeReferenceProductOccupancy(
      payload.referenceProductOccupancy,
    ),
    analyzedAt:
      typeof payload.analyzedAt === "number" && payload.analyzedAt > 0
        ? payload.analyzedAt
        : 0,
    confidence:
      typeof payload.confidence === "number" && Number.isFinite(payload.confidence)
        ? Math.max(0, Math.min(100, Math.round(payload.confidence)))
        : 0,
    sourceImageCount:
      typeof payload.sourceImageCount === "number" &&
      Number.isFinite(payload.sourceImageCount)
        ? Math.max(0, Math.round(payload.sourceImageCount))
        : 0,
  };
}
