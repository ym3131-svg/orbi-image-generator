import type { MaterialCategory } from "@/lib/materialLighting";
import {
  buildReferenceMaterialProfileSummary,
  formatMaterialCategories,
} from "@/lib/materialLighting";
import {
  EMPTY_REFERENCE_MATERIAL_PROFILE,
  normalizeReferenceMaterialProfile,
  type ReferenceMaterialProfile,
} from "@/lib/referenceMaterialProfile";
import {
  EMPTY_PHOTOGRAPHY_PROFILE,
  formatPhotographyProfileSummary,
  hasPhotographyProfile,
  normalizePhotographyProfile,
  type PhotographyProfile,
} from "@/lib/photographyProfile";

export type VisualDnaSourceMode = "manual" | "analyzed";

export type VisualAnalysisStatus =
  | "idle"
  | "analyzing"
  | "complete"
  | "failed";

export type VisualAnalysis = {
  sourceMode: VisualDnaSourceMode;
  status: VisualAnalysisStatus;
  lastAnalyzedAt: number | null;
  confidenceScore: number | null;
};

export type VisualDnaStyle = {
  lightingStyle: string;
  compositionStyle: string;
  backgroundStyle: string;
  colorTreatment: string;
  materialTreatment: string;
  mood: string;
};

export type VisualDnaReference = {
  id: string;
  url: string;
  brandName: string;
  weight: number;
  analysis: VisualAnalysis;
  referenceMaterialProfile: ReferenceMaterialProfile;
  photographyProfile: PhotographyProfile;
} & VisualDnaStyle;

export type WeightedStyleSummary = {
  lighting: string;
  composition: string;
  background: string;
  color: string;
  material: string;
  mood: string;
};

export const EMPTY_VISUAL_DNA_STYLE: VisualDnaStyle = {
  lightingStyle: "",
  compositionStyle: "",
  backgroundStyle: "",
  colorTreatment: "",
  materialTreatment: "",
  mood: "",
};

export const EMPTY_VISUAL_ANALYSIS: VisualAnalysis = {
  sourceMode: "manual",
  status: "idle",
  lastAnalyzedAt: null,
  confidenceScore: null,
};

export function createManualVisualAnalysis(): VisualAnalysis {
  return { ...EMPTY_VISUAL_ANALYSIS };
}

export function createAnalyzedVisualAnalysis(
  confidenceScore: number,
  analyzedAt = Date.now(),
): VisualAnalysis {
  return {
    sourceMode: "analyzed",
    status: "complete",
    lastAnalyzedAt: analyzedAt,
    confidenceScore,
  };
}

export function formatAnalysisDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export function visualAnalysisStatusLabel(
  analysis: VisualAnalysis,
): string {
  switch (analysis.status) {
    case "analyzing":
      return "Analyzing website…";
    case "complete":
      return "Analysis complete";
    case "failed":
      return "Analysis failed";
    default:
      return analysis.sourceMode === "analyzed"
        ? "Awaiting analysis"
        : "Manual entry";
  }
}

export const VISUAL_DNA_STYLE_FIELDS: {
  key: keyof VisualDnaStyle;
  label: string;
  placeholder: string;
}[] = [
  {
    key: "lightingStyle",
    label: "Lighting Style",
    placeholder: "Soft diffused natural light with gentle shadow falloff",
  },
  {
    key: "compositionStyle",
    label: "Composition Style",
    placeholder: "Minimal centered product with generous negative space",
  },
  {
    key: "backgroundStyle",
    label: "Background Style",
    placeholder: "Seamless warm grey and soft white tones",
  },
  {
    key: "colorTreatment",
    label: "Color Treatment",
    placeholder: "Muted silver, charcoal, and warm neutral palette",
  },
  {
    key: "materialTreatment",
    label: "Material Treatment",
    placeholder: "Matte oxidized metal with subtle silk texture",
  },
  {
    key: "mood",
    label: "Mood",
    placeholder: "Serene, contemplative, quietly luxurious",
  },
];

export function hasVisualDnaStyleAttributes(
  reference: Pick<VisualDnaReference, keyof VisualDnaStyle>,
): boolean {
  return VISUAL_DNA_STYLE_FIELDS.some((field) =>
    reference[field.key].trim(),
  );
}

export function visualDnaAnalysisSummary(reference: VisualDnaReference): string {
  const { analysis } = reference;

  if (analysis.status === "analyzing") {
    return "Analyzing website…";
  }

  if (analysis.status === "complete" && analysis.confidenceScore != null) {
    return `Analyzed · ${analysis.confidenceScore}% confidence`;
  }

  if (analysis.status === "failed") {
    return "Analysis failed — try again";
  }

  if (hasVisualDnaStyleAttributes(reference)) {
    return analysis.sourceMode === "analyzed"
      ? "Style attributes ready"
      : "Manual style attributes";
  }

  return "Not analyzed yet";
}

export function totalVisualDnaWeight(references: VisualDnaReference[]): number {
  return references.reduce((sum, ref) => sum + ref.weight, 0);
}

export function isVisualDnaValid(references: VisualDnaReference[]): boolean {
  return references.length > 0 && totalVisualDnaWeight(references) === 100;
}

function blendDimension(
  references: VisualDnaReference[],
  field: keyof VisualDnaStyle,
): string {
  return references
    .filter((ref) => ref[field].trim())
    .map((ref) => `${ref.weight}% ${ref.brandName} — ${ref[field].trim()}`)
    .join("; ");
}

export function buildWeightedStyleSummary(
  references: VisualDnaReference[],
): WeightedStyleSummary | null {
  if (references.length === 0) return null;

  return {
    lighting: blendDimension(references, "lightingStyle"),
    composition: blendDimension(references, "compositionStyle"),
    background: blendDimension(references, "backgroundStyle"),
    color: blendDimension(references, "colorTreatment"),
    material: blendDimension(references, "materialTreatment"),
    mood: blendDimension(references, "mood"),
  };
}

export type VisualDnaCues = {
  lighting: string;
  composition: string;
  background: string;
  color: string;
  material: string;
};

export function extractVisualDnaCues(
  references: VisualDnaReference[],
): VisualDnaCues {
  const sorted = [...references].sort((a, b) => b.weight - a.weight);

  function pick(field: keyof VisualDnaStyle): string {
    for (const reference of sorted) {
      const value = reference[field].trim();
      if (value) return value;
    }
    return "";
  }

  return {
    lighting: pick("lightingStyle"),
    composition: pick("compositionStyle"),
    background: pick("backgroundStyle"),
    color: pick("colorTreatment"),
    material: pick("materialTreatment"),
  };
}

export function buildReferenceMaterialProfilesSummary(
  references: VisualDnaReference[],
): string {
  const sorted = [...references].sort((a, b) => b.weight - a.weight);

  const parts = sorted
    .map((reference) => {
      const summary = buildReferenceMaterialProfileSummary(
        reference.referenceMaterialProfile,
      );
      if (!summary) return "";
      return `${reference.weight}% ${reference.brandName} — ${summary}`;
    })
    .filter(Boolean);

  return parts.join("; ");
}

export function buildReferencePhotographyProfilesSummary(
  references: VisualDnaReference[],
): string {
  const sorted = [...references].sort((a, b) => b.weight - a.weight);

  const parts = sorted
    .map((reference) => {
      if (!hasPhotographyProfile(reference.photographyProfile)) return "";
      const summary = formatPhotographyProfileSummary(
        reference.photographyProfile,
      );
      if (!summary) return "";
      return `${reference.weight}% ${reference.brandName} — ${summary}`;
    })
    .filter(Boolean);

  return parts.join("; ");
}

export function buildVisualDnaPromptSection(
  references: VisualDnaReference[],
  options?: { omitComposition?: boolean },
): string {
  if (references.length === 0) return "";

  const omitComposition = options?.omitComposition ?? false;
  const sorted = [...references].sort((a, b) => b.weight - a.weight);
  const parts = [
    "Brand Visual DNA — overall aesthetic from weighted reference sources",
  ];

  for (const ref of sorted) {
    const styleParts = [
      ref.lightingStyle.trim() &&
        `Lighting style: ${ref.lightingStyle.trim()}`,
      !omitComposition &&
        ref.compositionStyle.trim() &&
        `Composition style: ${ref.compositionStyle.trim()}`,
      ref.backgroundStyle.trim() &&
        `Background style: ${ref.backgroundStyle.trim()}`,
      ref.colorTreatment.trim() &&
        `Color treatment: ${ref.colorTreatment.trim()}`,
      ref.materialTreatment.trim() &&
        `Material treatment: ${ref.materialTreatment.trim()}`,
      ref.mood.trim() && `Mood: ${ref.mood.trim()}`,
    ].filter(Boolean);

    parts.push(
      `${ref.brandName} (${ref.url}, ${ref.weight}% weight). ${styleParts.join(". ")}`,
    );
  }

  const summary = buildWeightedStyleSummary(references);
  if (summary) {
    const synthesis = [
      summary.lighting && `Lighting synthesis: ${summary.lighting}`,
      !omitComposition &&
        summary.composition &&
        `Composition synthesis: ${summary.composition}`,
      summary.background && `Background synthesis: ${summary.background}`,
      summary.color && `Color synthesis: ${summary.color}`,
      summary.material && `Material synthesis: ${summary.material}`,
      summary.mood && `Mood synthesis: ${summary.mood}`,
    ].filter(Boolean);

    parts.push(`Weighted aesthetic synthesis. ${synthesis.join(". ")}`);
  }

  const materialProfilesSummary = buildReferenceMaterialProfilesSummary(references);
  if (materialProfilesSummary) {
    parts.push(
      `Reference material profiles from website imagery: ${materialProfilesSummary}`,
    );
  }

  const photographyProfilesSummary =
    buildReferencePhotographyProfilesSummary(references);
  if (photographyProfilesSummary) {
    parts.push(
      `Reference object photography profiles: ${photographyProfilesSummary}`,
    );
  }

  return parts.join(". ");
}

function migrateLegacyDetectedMaterials(
  detectedMaterials: unknown,
): MaterialCategory[] {
  if (!Array.isArray(detectedMaterials)) return [];

  const validCategories: MaterialCategory[] = [
    "metal",
    "ceramic",
    "glass",
    "stone",
    "textile",
    "leather",
    "wood",
    "pearl",
  ];

  return detectedMaterials.filter(
    (value): value is MaterialCategory =>
      typeof value === "string" &&
      validCategories.includes(value as MaterialCategory),
  );
}

export function normalizeVisualDnaReference(
  reference: Partial<VisualDnaReference> & {
    id: string;
    brandName: string;
  },
): VisualDnaReference {
  const legacyDetected = migrateLegacyDetectedMaterials(
    (reference as { detectedMaterials?: unknown }).detectedMaterials,
  );

  let referenceMaterialProfile = normalizeReferenceMaterialProfile(
    reference.referenceMaterialProfile,
  );

  if (
    legacyDetected.length > 0 &&
    referenceMaterialProfile.detectedMaterials.length === 0
  ) {
    referenceMaterialProfile = {
      ...referenceMaterialProfile,
      detectedMaterials: legacyDetected,
    };
  }

  return {
    id: reference.id,
    url: typeof reference.url === "string" ? reference.url : "",
    brandName: reference.brandName,
    weight: typeof reference.weight === "number" ? reference.weight : 0,
    lightingStyle:
      typeof reference.lightingStyle === "string" ? reference.lightingStyle : "",
    compositionStyle:
      typeof reference.compositionStyle === "string"
        ? reference.compositionStyle
        : "",
    backgroundStyle:
      typeof reference.backgroundStyle === "string"
        ? reference.backgroundStyle
        : "",
    colorTreatment:
      typeof reference.colorTreatment === "string"
        ? reference.colorTreatment
        : "",
    materialTreatment:
      typeof reference.materialTreatment === "string"
        ? reference.materialTreatment
        : "",
    mood: typeof reference.mood === "string" ? reference.mood : "",
    referenceMaterialProfile,
    photographyProfile: normalizePhotographyProfile(reference.photographyProfile),
    analysis:
      reference.analysis &&
      typeof reference.analysis === "object" &&
      typeof reference.analysis.sourceMode === "string"
        ? reference.analysis
        : { ...EMPTY_VISUAL_ANALYSIS },
  };
}

export function getDetectedMaterials(
  reference: VisualDnaReference,
): MaterialCategory[] {
  return reference.referenceMaterialProfile.detectedMaterials;
}

export function formatDetectedMaterials(reference: VisualDnaReference): string {
  return formatMaterialCategories(getDetectedMaterials(reference));
}

export { EMPTY_REFERENCE_MATERIAL_PROFILE, EMPTY_PHOTOGRAPHY_PROFILE };
