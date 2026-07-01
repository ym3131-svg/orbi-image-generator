import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";
import type { ReferenceLightingDna } from "@/lib/referenceLightingDna";

export const LIGHTING_REALISM_RETRY_THRESHOLD = 75;

export type DetectedImageLighting = {
  lightDirection: string;
  colorTemperature: string;
  shadowStrength: string;
  depthOfField: string;
  exposure: string;
  reflectionStyle: string;
};

export type LightingRealismScore = {
  overallScore: number;
  shadowConsistency: number;
  reflectionConsistency: number;
  exposureConsistency: number;
  depthOfFieldConsistency: number;
  colorTemperatureConsistency: number;
  detectedLighting: DetectedImageLighting;
  issues: string[];
  scoredAt: number;
};

export const EMPTY_DETECTED_IMAGE_LIGHTING: DetectedImageLighting = {
  lightDirection: "",
  colorTemperature: "",
  shadowStrength: "",
  depthOfField: "",
  exposure: "",
  reflectionStyle: "",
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

export function normalizeDetectedImageLighting(
  value: unknown,
): DetectedImageLighting {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<DetectedImageLighting>)
      : {};

  return {
    lightDirection: readString(payload.lightDirection),
    colorTemperature: readString(payload.colorTemperature),
    shadowStrength: readString(payload.shadowStrength),
    depthOfField: readString(payload.depthOfField),
    exposure: readString(payload.exposure),
    reflectionStyle: readString(payload.reflectionStyle),
  };
}

export function normalizeLightingRealismScore(
  value: unknown,
): LightingRealismScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<LightingRealismScore>;
  const overallScore = clampScore(score.overallScore, -1);
  if (overallScore < 0) return undefined;

  return {
    overallScore,
    shadowConsistency: clampScore(score.shadowConsistency, overallScore),
    reflectionConsistency: clampScore(
      score.reflectionConsistency,
      overallScore,
    ),
    exposureConsistency: clampScore(score.exposureConsistency, overallScore),
    depthOfFieldConsistency: clampScore(
      score.depthOfFieldConsistency,
      overallScore,
    ),
    colorTemperatureConsistency: clampScore(
      score.colorTemperatureConsistency,
      overallScore,
    ),
    detectedLighting: normalizeDetectedImageLighting(score.detectedLighting),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function shouldRetryLightingRealism(score: number): boolean {
  return score < LIGHTING_REALISM_RETRY_THRESHOLD;
}

export function lightingRealismStatus(
  score: number | null | undefined,
): "pass" | "fail" | "unknown" {
  if (typeof score !== "number") return "unknown";
  return score >= LIGHTING_REALISM_RETRY_THRESHOLD ? "pass" : "fail";
}

export function buildLightingRealismRetryPrompt(
  basePrompt: string,
  issues: string[] = [],
): string {
  const issueBlock =
    issues.length > 0
      ? `\n\nIssues:\n${issues.map((issue) => `* ${issue}`).join("\n")}`
      : "";

  return `${basePrompt.trim()}

The product appears lit differently than the scene.

Match:
- shadows
- reflections
- exposure
- color temperature

The product must appear physically present.${issueBlock}`;
}

export async function scoreLightingRealism(input: {
  generatedImageSrc: string;
  referenceLightingDna: ReferenceLightingDna;
  openaiApiKey?: string;
}): Promise<LightingRealismScore> {
  const response = await fetch("/api/score-lighting-realism", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generatedImageSrc: input.generatedImageSrc,
      referenceLightingDna: input.referenceLightingDna,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    lightingRealismScore?: LightingRealismScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeLightingRealismScore(data.lightingRealismScore);
  if (!normalized) {
    throw new Error("Lighting realism scoring completed without score data.");
  }

  return normalized;
}
