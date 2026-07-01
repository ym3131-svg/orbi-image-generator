import type { BrandMatchScore } from "@/lib/brandMatchScore";
import { computeFinalScore } from "@/lib/brandMatchScore";
import type { LightingRealismScore } from "@/lib/lightingRealismScore";
import type { ReflectionRealismScore } from "@/lib/reflectionRealismScore";
import type { EnvironmentalIntegrationScore } from "@/lib/environmentalIntegrationScore";
import type { AestheticQualityScore } from "@/lib/aestheticQualityScore";
import type { ProductMatchScore } from "@/lib/productMatchScore";

export type ScoredGenerationAttempt = {
  attemptNumber: number;
  src: string;
  prompt: string;
  productMatchScore?: ProductMatchScore;
  brandMatchScore?: BrandMatchScore;
  lightingRealismScore?: LightingRealismScore;
  reflectionRealismScore?: ReflectionRealismScore;
  environmentalIntegrationScore?: EnvironmentalIntegrationScore;
  aestheticQualityScore?: AestheticQualityScore;
  finalScore: number | null;
};

export function selectBestScoredAttempt(
  attempts: ScoredGenerationAttempt[],
): ScoredGenerationAttempt | null {
  if (attempts.length === 0) return null;

  return attempts.reduce((best, current) => {
    const bestValue = best.finalScore ?? -1;
    const currentValue = current.finalScore ?? -1;
    return currentValue > bestValue ? current : best;
  });
}

export function buildScoredAttempt(input: {
  attemptNumber: number;
  src: string;
  prompt: string;
  productMatchScore?: ProductMatchScore;
  brandMatchScore?: BrandMatchScore;
  lightingRealismScore?: LightingRealismScore;
  reflectionRealismScore?: ReflectionRealismScore;
  environmentalIntegrationScore?: EnvironmentalIntegrationScore;
  aestheticQualityScore?: AestheticQualityScore;
}): ScoredGenerationAttempt {
  const baseFinalScore = computeFinalScore(
    input.productMatchScore?.overallScore,
    input.brandMatchScore?.brandScore,
  );
  const realismScores = [
    input.lightingRealismScore?.overallScore,
    input.reflectionRealismScore?.overallScore,
    input.environmentalIntegrationScore?.overallScore,
    input.aestheticQualityScore?.overallScore,
  ].filter((score): score is number => typeof score === "number");

  let finalScore = baseFinalScore;
  if (realismScores.length > 0) {
    const realismAverage = Math.round(
      realismScores.reduce((sum, score) => sum + score, 0) /
        realismScores.length,
    );
    finalScore =
      typeof baseFinalScore === "number"
        ? Math.round((baseFinalScore + realismAverage) / 2)
        : realismAverage;
  }

  return {
    ...input,
    finalScore,
  };
}

export function partitionScoredAttempts(
  attempts: ScoredGenerationAttempt[],
  best: ScoredGenerationAttempt,
): {
  previousAttempts: ScoredGenerationAttempt[];
  retryCount: number;
  allFinalScores: number[];
} {
  const allFinalScores = attempts
    .map((attempt) => attempt.finalScore)
    .filter((score): score is number => typeof score === "number");

  return {
    previousAttempts: attempts.filter((attempt) => attempt !== best),
    retryCount: Math.max(0, attempts.length - 1),
    allFinalScores,
  };
}

export function isCampaignCreativeType(
  creativeType: string | undefined,
): boolean {
  return creativeType === "brand-campaign";
}
