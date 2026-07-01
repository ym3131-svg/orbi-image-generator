import type { VisualDnaReference } from "@/lib/visualDna";
import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";

export type BrandMatchScore = {
  brandScore: number;
  compositionScore: number;
  lightingScore: number;
  moodScore: number;
  photographyScore: number;
  luxuryScore: number;
  issues: string[];
  scoredAt: number;
};

export type MatchQualityTier = "excellent" | "acceptable" | "weak";

export const FINAL_SCORE_PRODUCT_WEIGHT = 0.6;
export const FINAL_SCORE_BRAND_WEIGHT = 0.4;
export const BRAND_MATCH_RETRY_THRESHOLD = 75;
export const MATCH_QUALITY_EXCELLENT_THRESHOLD = 90;

function clampScore(value: unknown, fallback = 0): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return fallback;
  }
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

export function normalizeBrandMatchScore(
  value: unknown,
): BrandMatchScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<BrandMatchScore>;
  const brandScore = clampScore(score.brandScore, -1);
  if (brandScore < 0) return undefined;

  return {
    brandScore,
    compositionScore: clampScore(score.compositionScore, brandScore),
    lightingScore: clampScore(score.lightingScore, brandScore),
    moodScore: clampScore(score.moodScore, brandScore),
    photographyScore: clampScore(score.photographyScore, brandScore),
    luxuryScore: clampScore(score.luxuryScore, brandScore),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function matchQualityTier(score: number): MatchQualityTier {
  if (score >= MATCH_QUALITY_EXCELLENT_THRESHOLD) return "excellent";
  if (score >= BRAND_MATCH_RETRY_THRESHOLD) return "acceptable";
  return "weak";
}

export function matchQualityLabel(tier: MatchQualityTier): string {
  if (tier === "excellent") return "Excellent";
  if (tier === "acceptable") return "Acceptable";
  return "Weak";
}

export function matchQualityEmoji(tier: MatchQualityTier): string {
  if (tier === "excellent") return "🟢";
  if (tier === "acceptable") return "🟡";
  return "🔴";
}

export function computeFinalScore(
  productScore?: number | null,
  brandScore?: number | null,
): number | null {
  const hasProduct = typeof productScore === "number";
  const hasBrand = typeof brandScore === "number";

  if (hasProduct && hasBrand) {
    return Math.round(
      productScore * FINAL_SCORE_PRODUCT_WEIGHT +
        brandScore * FINAL_SCORE_BRAND_WEIGHT,
    );
  }

  if (hasProduct) return productScore;
  if (hasBrand) return brandScore;
  return null;
}

export function jobImageBrandScore(image: {
  brandMatchScore?: BrandMatchScore;
  brandFidelity?: { bestScore?: number };
}): number | null {
  if (typeof image.brandFidelity?.bestScore === "number") {
    return image.brandFidelity.bestScore;
  }

  return typeof image.brandMatchScore?.brandScore === "number"
    ? image.brandMatchScore.brandScore
    : null;
}

export function averageBrandMatchScore(
  images: Array<{
    brandMatchScore?: BrandMatchScore;
    brandFidelity?: { bestScore?: number };
  }>,
): number | null {
  const scores = images
    .map((image) => jobImageBrandScore(image))
    .filter((value): value is number => typeof value === "number");

  if (scores.length === 0) return null;

  return Math.round(
    scores.reduce((total, value) => total + value, 0) / scores.length,
  );
}

export function averageFinalScore(
  images: Array<{ finalScore?: number }>,
): number | null {
  const scores = images
    .map((image) => image.finalScore)
    .filter((value): value is number => typeof value === "number");

  if (scores.length === 0) return null;

  return Math.round(
    scores.reduce((total, value) => total + value, 0) / scores.length,
  );
}

export type BrandMatchReferenceInput = Pick<
  VisualDnaReference,
  | "url"
  | "brandName"
  | "weight"
  | "lightingStyle"
  | "compositionStyle"
  | "backgroundStyle"
  | "colorTreatment"
  | "materialTreatment"
  | "mood"
  | "photographyProfile"
>;

export async function prepareBrandMatchContext(
  references: BrandMatchReferenceInput[],
): Promise<{ referenceImageUrls: string[] }> {
  const response = await fetch("/api/prepare-brand-match-context", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visualDnaReferences: references }),
  });

  const data = (await response.json()) as {
    referenceImageUrls?: string[];
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  if (!data.referenceImageUrls?.length) {
    throw new Error("Could not prepare brand reference images.");
  }

  return { referenceImageUrls: data.referenceImageUrls };
}

export async function scoreBrandMatch(input: {
  generatedImageSrc: string;
  referenceImageUrls: string[];
  visualDnaReferences: BrandMatchReferenceInput[];
  openaiApiKey?: string;
}): Promise<BrandMatchScore> {
  const response = await fetch("/api/score-brand-match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generatedImageSrc: input.generatedImageSrc,
      referenceImageUrls: input.referenceImageUrls,
      visualDnaReferences: input.visualDnaReferences,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    brandMatchScore?: BrandMatchScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeBrandMatchScore(data.brandMatchScore);
  if (!normalized) {
    throw new Error("Brand match scoring completed without score data.");
  }

  return normalized;
}
