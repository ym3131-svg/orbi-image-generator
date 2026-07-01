import type { ProductImage } from "@/lib/productMemory";
import { throwIfGenerationResponseNotOk } from "@/lib/ensureError";

export type ProductMatchScore = {
  overallScore: number;
  realismScore?: number;
  silhouetteScore: number;
  materialScore: number;
  colorScore: number;
  featureScore: number;
  issues: string[];
  scoredAt: number;
};

export type ProductMatchMode = "preservation" | "photography";

export type ProductMatchTier = "exact" | "similar" | "drifted";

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

export function normalizeProductMatchScore(
  value: unknown,
): ProductMatchScore | undefined {
  if (!value || typeof value !== "object") return undefined;

  const score = value as Partial<ProductMatchScore>;
  const overallScore = clampScore(score.overallScore, -1);
  if (overallScore < 0) return undefined;

  return {
    overallScore,
    realismScore:
      typeof score.realismScore === "number"
        ? clampScore(score.realismScore, overallScore)
        : undefined,
    silhouetteScore: clampScore(score.silhouetteScore, overallScore),
    materialScore: clampScore(score.materialScore, overallScore),
    colorScore: clampScore(score.colorScore, overallScore),
    featureScore: clampScore(score.featureScore, overallScore),
    issues: normalizeIssues(score.issues),
    scoredAt:
      typeof score.scoredAt === "number" && score.scoredAt > 0
        ? score.scoredAt
        : Date.now(),
  };
}

export function productMatchTier(score: number): ProductMatchTier {
  if (score >= 90) return "exact";
  if (score >= 75) return "similar";
  return "drifted";
}

export function productMatchTierLabel(tier: ProductMatchTier): string {
  if (tier === "exact") return "Exact";
  if (tier === "similar") return "Similar";
  return "Drifted";
}

export function productMatchTierEmoji(tier: ProductMatchTier): string {
  if (tier === "exact") return "🟢";
  if (tier === "similar") return "🟡";
  return "🔴";
}

export function formatProductMatchBadge(score: ProductMatchScore): string {
  const tier = productMatchTier(score.overallScore);
  return `${productMatchTierEmoji(tier)} ${score.overallScore}% ${productMatchTierLabel(tier)}`;
}

export function jobImageMatchScore(image: {
  productMatchScore?: ProductMatchScore;
  productFidelity?: { bestScore?: number };
}): number | null {
  if (typeof image.productFidelity?.bestScore === "number") {
    return image.productFidelity.bestScore;
  }

  return typeof image.productMatchScore?.overallScore === "number"
    ? image.productMatchScore.overallScore
    : null;
}

export function averageProductMatchScore(
  images: Array<{
    productMatchScore?: ProductMatchScore;
    productFidelity?: { bestScore?: number };
  }>,
): number | null {
  const scores = images
    .map((image) => jobImageMatchScore(image))
    .filter((value): value is number => typeof value === "number");

  if (scores.length === 0) return null;

  return Math.round(
    scores.reduce((total, value) => total + value, 0) / scores.length,
  );
}

export async function scoreProductMatch(input: {
  sourceImage: ProductImage;
  generatedImageSrc: string;
  preserveFeatures?: string[];
  openaiApiKey?: string;
  mode?: ProductMatchMode;
  referenceImages?: ProductImage[];
}): Promise<ProductMatchScore> {
  const response = await fetch("/api/score-product-match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sourceImage: input.sourceImage,
      generatedImageSrc: input.generatedImageSrc,
      preserveFeatures: input.preserveFeatures,
      openaiApiKey: input.openaiApiKey?.trim() || undefined,
      mode: input.mode,
      referenceImages: input.referenceImages,
    }),
  });

  const data = (await response.json()) as {
    productMatchScore?: ProductMatchScore;
    error?: string;
  };

  throwIfGenerationResponseNotOk(response, data);

  const normalized = normalizeProductMatchScore(data.productMatchScore);
  if (!normalized) {
    throw new Error("Product match scoring completed without score data.");
  }

  return normalized;
}
