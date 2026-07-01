import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { ReferenceCameraDna } from "@/lib/referenceCameraDna";
import type { ReferenceLightingDna } from "@/lib/referenceLightingDna";
import type { ProductGroup } from "@/lib/productGroups";

export const ENVIRONMENTAL_INTEGRATION_RETRY_THRESHOLD = 75;

export type DetectedEnvironmentalIntegration = {
  cameraDistance: string;
  productScale: string;
  perspective: string;
  crop: string;
  grounding: string;
  contactShadow: string;
};

export type EnvironmentalIntegrationScore = {
  overallScore: number;
  groundingScore: number;
  contactShadowScore: number;
  perspectiveScore: number;
  scaleScore: number;
  cameraMatchScore: number;
  physicalPresenceScore: number;
  detectedIntegration: DetectedEnvironmentalIntegration;
  issues: string[];
  scoredAt: number;
};

export const EMPTY_DETECTED_ENVIRONMENTAL_INTEGRATION: DetectedEnvironmentalIntegration =
  {
    cameraDistance: "",
    productScale: "",
    perspective: "",
    crop: "",
    grounding: "",
    contactShadow: "",
  };

function clampScore(value: unknown, fallback = 0): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeIssues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\n|;+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeDetectedEnvironmentalIntegration(
  value: unknown,
): DetectedEnvironmentalIntegration {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<DetectedEnvironmentalIntegration>)
      : {};

  return {
    cameraDistance: readString(payload.cameraDistance),
    productScale: readString(payload.productScale),
    perspective: readString(payload.perspective),
    crop: readString(payload.crop),
    grounding: readString(payload.grounding),
    contactShadow: readString(payload.contactShadow),
  };
}

export function normalizeEnvironmentalIntegrationScore(
  value: unknown,
): EnvironmentalIntegrationScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<EnvironmentalIntegrationScore>;
  const overallScore = clampScore(score.overallScore, -1);
  if (overallScore < 0) return undefined;

  return {
    overallScore,
    groundingScore: clampScore(score.groundingScore, overallScore),
    contactShadowScore: clampScore(score.contactShadowScore, overallScore),
    perspectiveScore: clampScore(score.perspectiveScore, overallScore),
    scaleScore: clampScore(score.scaleScore, overallScore),
    cameraMatchScore: clampScore(score.cameraMatchScore, overallScore),
    physicalPresenceScore: clampScore(
      score.physicalPresenceScore,
      overallScore,
    ),
    detectedIntegration: normalizeDetectedEnvironmentalIntegration(
      score.detectedIntegration,
    ),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function shouldRetryEnvironmentalIntegration(score: number): boolean {
  return score < ENVIRONMENTAL_INTEGRATION_RETRY_THRESHOLD;
}

export function environmentalIntegrationStatus(
  score: number | null | undefined,
): "pass" | "fail" | "unknown" {
  if (typeof score !== "number") return "unknown";
  return score >= ENVIRONMENTAL_INTEGRATION_RETRY_THRESHOLD ? "pass" : "fail";
}

export function looksPhotographic(
  score: EnvironmentalIntegrationScore | null | undefined,
): boolean | null {
  if (!score) return null;
  return score.overallScore >= ENVIRONMENTAL_INTEGRATION_RETRY_THRESHOLD;
}

export function buildEnvironmentalIntegrationRetryPrompt(
  basePrompt: string,
  issues: string[] = [],
): string {
  const issueBlock =
    issues.length > 0
      ? `\n\nIssues:\n${issues.map((issue) => `* ${issue}`).join("\n")}`
      : "";

  const productLockReminder = basePrompt.includes("PRODUCT LOCK")
    ? "\n\nPRODUCT LOCK: Do not alter product geometry, bead count, construction, materials, or proportions — fix grounding, shadows, camera angle, and crop only."
    : "";

  return `${basePrompt.trim()}

The product does not appear physically integrated into the scene.

Fix:
- contact shadow
- grounding
- product scale
- camera angle
- perspective
- crop
- physical presence

The product must look photographed in the scene, not pasted onto it.${issueBlock}${productLockReminder}`;
}

export type CampaignRealismRetryIssues = {
  lightingIssues?: string[];
  reflectionIssues?: string[];
  environmentalIssues?: string[];
  aestheticIssues?: string[];
};

export function buildCombinedCampaignRealismRetryPrompt(
  basePrompt: string,
  issues: CampaignRealismRetryIssues,
): string {
  const blocks: string[] = [basePrompt.trim()];
  const hasLighting = (issues.lightingIssues?.length ?? 0) > 0;
  const hasReflection = (issues.reflectionIssues?.length ?? 0) > 0;
  const hasEnvironmental = (issues.environmentalIssues?.length ?? 0) > 0;
  const hasAesthetic = (issues.aestheticIssues?.length ?? 0) > 0;
  const productLocked = basePrompt.includes("PRODUCT LOCK");

  if (hasLighting) {
    blocks.push(`
The product appears lit differently than the scene.

Match:
- shadows
- reflections
- exposure
- color temperature

The product must appear physically present.${productLocked ? " Do not alter product geometry, materials, or surface finish." : ""}`);
  }

  if (hasReflection) {
    blocks.push(productLocked
      ? `
Scene lighting reflections need adjustment on the existing product surface.

Adjust scene-level lighting integration only:
- environmental highlights
- ambient reflections from the scene
- shadow placement

Preserve exact product gloss, texture, specular character, materials, and construction from supplied images.`
      : `
The product reflections do not match the environment.

Adjust:
- highlights
- ambient reflections
- specular behavior

The product must appear photographed within the scene.`);
  }

  if (hasEnvironmental) {
    blocks.push(`
The product does not appear physically integrated into the scene.

Fix:
- contact shadow
- grounding
- product scale
- camera angle
- perspective
- crop
- physical presence

The product must look photographed in the scene, not pasted onto it.`);
  }

  if (hasAesthetic) {
    blocks.push(`
The composition is not commercially usable. Improve visual balance, product placement, crop, scene coherence, and editorial product photography quality.${productLocked ? " Do not alter product geometry, materials, or surface finish." : ""}`);
  }

  const allIssues = [
    ...(issues.lightingIssues ?? []).map((issue) => `Lighting: ${issue}`),
    ...(issues.reflectionIssues ?? []).map((issue) => `Reflection: ${issue}`),
    ...(issues.environmentalIssues ?? []).map(
      (issue) => `Integration: ${issue}`,
    ),
    ...(issues.aestheticIssues ?? []).map((issue) => `Aesthetic: ${issue}`),
  ];

  if (allIssues.length > 0) {
    blocks.push(`\nIssues:\n${allIssues.map((issue) => `* ${issue}`).join("\n")}`);
  }

  return blocks.join("\n");
}

export async function scoreEnvironmentalIntegration(input: {
  generatedImageSrc: string;
  creativeReferences: CreativeReferenceImage[];
  referenceCameraDna: ReferenceCameraDna;
  referenceLightingDna?: ReferenceLightingDna | null;
  referenceProductOccupancy?: number;
  productGroup?: Pick<ProductGroup, "label" | "productVisualDna"> | null;
  openaiApiKey?: string;
}): Promise<EnvironmentalIntegrationScore> {
  const response = await fetch("/api/score-environmental-integration", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generatedImageSrc: input.generatedImageSrc,
      creativeReferences: input.creativeReferences,
      referenceCameraDna: input.referenceCameraDna,
      referenceLightingDna: input.referenceLightingDna ?? undefined,
      referenceProductOccupancy: input.referenceProductOccupancy ?? undefined,
      productGroup: input.productGroup
        ? {
            label: input.productGroup.label,
            productVisualDna: input.productGroup.productVisualDna,
          }
        : undefined,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    environmentalIntegrationScore?: EnvironmentalIntegrationScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeEnvironmentalIntegrationScore(
    data.environmentalIntegrationScore,
  );
  if (!normalized) {
    throw new Error(
      "Environmental integration scoring completed without score data.",
    );
  }

  return normalized;
}
