import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";
import type { ReferenceReflectionDna } from "@/lib/referenceReflectionDna";
import type { ProductSurfaceDna } from "@/lib/productSurfaceDna";

export const REFLECTION_REALISM_RETRY_THRESHOLD = 75;

export type DetectedImageReflection = {
  reflectionStyle: string;
  highlightShape: string;
  specularStrength: string;
  ambientBounce: string;
  environmentalColor: string;
};

export type ReflectionRealismScore = {
  overallScore: number;
  highlightConsistency: number;
  reflectionColorConsistency: number;
  specularPlacementConsistency: number;
  environmentalReflectionConsistency: number;
  surfaceRealism: number;
  detectedReflection: DetectedImageReflection;
  issues: string[];
  scoredAt: number;
};

export const EMPTY_DETECTED_IMAGE_REFLECTION: DetectedImageReflection = {
  reflectionStyle: "",
  highlightShape: "",
  specularStrength: "",
  ambientBounce: "",
  environmentalColor: "",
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

export function normalizeDetectedImageReflection(
  value: unknown,
): DetectedImageReflection {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<DetectedImageReflection>)
      : {};

  return {
    reflectionStyle: readString(payload.reflectionStyle),
    highlightShape: readString(payload.highlightShape),
    specularStrength: readString(payload.specularStrength),
    ambientBounce: readString(payload.ambientBounce),
    environmentalColor: readString(payload.environmentalColor),
  };
}

export function normalizeReflectionRealismScore(
  value: unknown,
): ReflectionRealismScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<ReflectionRealismScore>;
  const overallScore = clampScore(score.overallScore, -1);
  if (overallScore < 0) return undefined;

  return {
    overallScore,
    highlightConsistency: clampScore(
      score.highlightConsistency,
      overallScore,
    ),
    reflectionColorConsistency: clampScore(
      score.reflectionColorConsistency,
      overallScore,
    ),
    specularPlacementConsistency: clampScore(
      score.specularPlacementConsistency,
      overallScore,
    ),
    environmentalReflectionConsistency: clampScore(
      score.environmentalReflectionConsistency,
      overallScore,
    ),
    surfaceRealism: clampScore(score.surfaceRealism, overallScore),
    detectedReflection: normalizeDetectedImageReflection(
      score.detectedReflection,
    ),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function shouldRetryReflectionRealism(score: number): boolean {
  return score < REFLECTION_REALISM_RETRY_THRESHOLD;
}

export function reflectionRealismStatus(
  score: number | null | undefined,
): "pass" | "fail" | "unknown" {
  if (typeof score !== "number") return "unknown";
  return score >= REFLECTION_REALISM_RETRY_THRESHOLD ? "pass" : "fail";
}

export function buildReflectionRealismRetryPrompt(
  basePrompt: string,
  issues: string[] = [],
): string {
  const issueBlock =
    issues.length > 0
      ? `\n\nIssues:\n${issues.map((issue) => `* ${issue}`).join("\n")}`
      : "";

  return `${basePrompt.trim()}

The product reflections do not match the environment.

Adjust:
- highlights
- ambient reflections
- specular behavior

The product must appear photographed within the scene.${issueBlock}`;
}

export async function scoreReflectionRealism(input: {
  generatedImageSrc: string;
  referenceReflectionDna: ReferenceReflectionDna;
  productSurfaceDna?: ProductSurfaceDna | null;
  openaiApiKey?: string;
}): Promise<ReflectionRealismScore> {
  const response = await fetch("/api/score-reflection-realism", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generatedImageSrc: input.generatedImageSrc,
      referenceReflectionDna: input.referenceReflectionDna,
      productSurfaceDna: input.productSurfaceDna ?? undefined,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    reflectionRealismScore?: ReflectionRealismScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeReflectionRealismScore(
    data.reflectionRealismScore,
  );
  if (!normalized) {
    throw new Error(
      "Reflection realism scoring completed without score data.",
    );
  }

  return normalized;
}
