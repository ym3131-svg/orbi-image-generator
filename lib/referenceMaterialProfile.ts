import type { MaterialCategory } from "@/lib/materialLighting";
import { MATERIAL_CATEGORIES } from "@/lib/materialLighting";

export type MaterialLightingRule = {
  lightingStyle: string;
  shadowTreatment: string;
  reflectionBehavior: string;
  surfaceTextureCues: string;
};

export type ReferenceMaterialProfile = {
  detectedMaterials: MaterialCategory[];
  objectTypes: string[];
  materialLightingRules: Partial<Record<MaterialCategory, MaterialLightingRule>>;
  confidence: number;
  analyzedAt: number | null;
};

export const EMPTY_MATERIAL_LIGHTING_RULE: MaterialLightingRule = {
  lightingStyle: "",
  shadowTreatment: "",
  reflectionBehavior: "",
  surfaceTextureCues: "",
};

export const EMPTY_REFERENCE_MATERIAL_PROFILE: ReferenceMaterialProfile = {
  detectedMaterials: [],
  objectTypes: [],
  materialLightingRules: {},
  confidence: 0,
  analyzedAt: null,
};

export function hasReferenceMaterialProfile(
  profile: ReferenceMaterialProfile | null | undefined,
): boolean {
  if (!profile) return false;

  return (
    profile.detectedMaterials.length > 0 ||
    profile.objectTypes.length > 0 ||
    Object.keys(profile.materialLightingRules).length > 0
  );
}

export function normalizeMaterialLightingRule(
  value: unknown,
): MaterialLightingRule {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_MATERIAL_LIGHTING_RULE };
  }

  const rule = value as Partial<MaterialLightingRule>;
  return {
    lightingStyle:
      typeof rule.lightingStyle === "string" ? rule.lightingStyle : "",
    shadowTreatment:
      typeof rule.shadowTreatment === "string" ? rule.shadowTreatment : "",
    reflectionBehavior:
      typeof rule.reflectionBehavior === "string"
        ? rule.reflectionBehavior
        : "",
    surfaceTextureCues:
      typeof rule.surfaceTextureCues === "string"
        ? rule.surfaceTextureCues
        : "",
  };
}

export function normalizeReferenceMaterialProfile(
  value: unknown,
): ReferenceMaterialProfile {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_REFERENCE_MATERIAL_PROFILE };
  }

  const profile = value as Partial<ReferenceMaterialProfile>;
  const detectedMaterials = Array.isArray(profile.detectedMaterials)
    ? profile.detectedMaterials.filter(
        (item): item is MaterialCategory =>
          typeof item === "string" &&
          MATERIAL_CATEGORIES.includes(item as MaterialCategory),
      )
    : [];

  const objectTypes = Array.isArray(profile.objectTypes)
    ? profile.objectTypes
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  const materialLightingRules: Partial<
    Record<MaterialCategory, MaterialLightingRule>
  > = {};

  if (
    profile.materialLightingRules &&
    typeof profile.materialLightingRules === "object"
  ) {
    for (const category of MATERIAL_CATEGORIES) {
      const rule = (
        profile.materialLightingRules as Partial<
          Record<MaterialCategory, unknown>
        >
      )[category];
      if (rule) {
        const normalized = normalizeMaterialLightingRule(rule);
        if (
          normalized.lightingStyle.trim() ||
          normalized.shadowTreatment.trim() ||
          normalized.reflectionBehavior.trim() ||
          normalized.surfaceTextureCues.trim()
        ) {
          materialLightingRules[category] = normalized;
        }
      }
    }
  }

  return {
    detectedMaterials,
    objectTypes,
    materialLightingRules,
    confidence:
      typeof profile.confidence === "number"
        ? Math.max(0, Math.min(100, Math.round(profile.confidence)))
        : 0,
    analyzedAt:
      typeof profile.analyzedAt === "number" ? profile.analyzedAt : null,
  };
}

export function formatMaterialLightingRule(rule: MaterialLightingRule): string {
  return [
    rule.lightingStyle.trim() &&
      `lighting ${rule.lightingStyle.trim()}`,
    rule.shadowTreatment.trim() &&
      `shadows ${rule.shadowTreatment.trim()}`,
    rule.reflectionBehavior.trim() &&
      `reflections ${rule.reflectionBehavior.trim()}`,
    rule.surfaceTextureCues.trim() &&
      `surface ${rule.surfaceTextureCues.trim()}`,
  ]
    .filter(Boolean)
    .join(", ");
}
