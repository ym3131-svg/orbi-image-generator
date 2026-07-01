import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";
import type { CampaignPromptStrategy } from "@/lib/campaignPromptStrategy";
import { influenceTierLabel } from "@/lib/campaignPromptStrategy";

export const AESTHETIC_QUALITY_RETRY_THRESHOLD = 75;

export type AestheticQualityScore = {
  overallScore: number;
  compositionQuality: number;
  visualBalance: number;
  cropQuality: number;
  productScaleScore: number;
  sceneCoherence: number;
  commercialUsability: number;
  editorialFeel: number;
  lightingConsistency: number;
  referenceSimilarity: string;
  issues: string[];
  scoredAt: number;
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

export function normalizeAestheticQualityScore(
  value: unknown,
): AestheticQualityScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<AestheticQualityScore>;
  const overallScore = clampScore(score.overallScore, -1);
  if (overallScore < 0) return undefined;

  return {
    overallScore,
    compositionQuality: clampScore(score.compositionQuality, overallScore),
    visualBalance: clampScore(score.visualBalance, overallScore),
    cropQuality: clampScore(score.cropQuality, overallScore),
    productScaleScore: clampScore(score.productScaleScore, overallScore),
    sceneCoherence: clampScore(score.sceneCoherence, overallScore),
    commercialUsability: clampScore(score.commercialUsability, overallScore),
    editorialFeel: clampScore(score.editorialFeel, overallScore),
    lightingConsistency: clampScore(score.lightingConsistency, overallScore),
    referenceSimilarity: readString(score.referenceSimilarity),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function shouldRetryAestheticQuality(score: number): boolean {
  return score < AESTHETIC_QUALITY_RETRY_THRESHOLD;
}

export function aestheticQualityStatus(
  score: number | null | undefined,
): "pass" | "fail" | "unknown" {
  if (typeof score !== "number") return "unknown";
  return score >= AESTHETIC_QUALITY_RETRY_THRESHOLD ? "pass" : "fail";
}

export function aestheticSubScoreStatus(
  score: number | null | undefined,
): "pass" | "fail" | "unknown" {
  if (typeof score !== "number") return "unknown";
  return score >= AESTHETIC_QUALITY_RETRY_THRESHOLD ? "pass" : "fail";
}

export function expectedReferenceSimilarityLabel(
  strategy: CampaignPromptStrategy,
): string {
  return influenceTierLabel(strategy.compositionInfluence);
}

export function buildAestheticQualityRetryPrompt(
  basePrompt: string,
  issues: string[] = [],
): string {
  const issueBlock =
    issues.length > 0
      ? `\n\nIssues:\n${issues.map((issue) => `* ${issue}`).join("\n")}`
      : "";
  const productLockReminder = basePrompt.includes("PRODUCT LOCK")
    ? "\n\nPRODUCT LOCK: Do not alter product geometry, bead count, construction, materials, texture, gloss, or proportions — improve composition, crop, and scene styling only."
    : "";

  return `${basePrompt.trim()}

The composition is not commercially usable. Improve visual balance, product placement, crop, scene coherence, and editorial product photography quality.${issueBlock}${productLockReminder}`;
}

export async function scoreAestheticQuality(input: {
  generatedImageSrc: string;
  promptStrategy: CampaignPromptStrategy;
  referenceStyling?: string;
  referenceColorPalette?: string;
  openaiApiKey?: string;
}): Promise<AestheticQualityScore> {
  const response = await fetch("/api/score-aesthetic-quality", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generatedImageSrc: input.generatedImageSrc,
      promptStrategy: input.promptStrategy,
      referenceStyling: input.referenceStyling,
      referenceColorPalette: input.referenceColorPalette,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    aestheticQualityScore?: AestheticQualityScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeAestheticQualityScore(data.aestheticQualityScore);
  if (!normalized) {
    throw new Error("Aesthetic quality scoring completed without score data.");
  }

  return normalized;
}
