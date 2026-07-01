import type { ProductMatchScore } from "@/lib/productMatchScore";
import { normalizeProductMatchScore } from "@/lib/productMatchScore";
import { productMatchTier } from "@/lib/productMatchScore";

export const FIDELITY_RETRY_THRESHOLD = 75;
export const FIDELITY_WARNING_THRESHOLD = 90;
export const MAX_FIDELITY_RETRIES = 2;

export type ProductFidelityAttempt = {
  attemptNumber: number;
  src: string;
  prompt: string;
  productMatchScore: ProductMatchScore;
};

export type ProductFidelityMeta = {
  retryCount: number;
  bestScore: number;
  allScores: number[];
  previousAttempts: ProductFidelityAttempt[];
  fidelityWarning: boolean;
};

export function shouldRetryProductMatch(score: number): boolean {
  return score < FIDELITY_RETRY_THRESHOLD;
}

export function shouldWarnProductMatch(score: number): boolean {
  return score >= FIDELITY_RETRY_THRESHOLD && score < FIDELITY_WARNING_THRESHOLD;
}

import { PRODUCT_SURFACE_LOCK_SUMMARY } from "@/lib/productSurfaceLock";

export function buildProductFidelityRetryPrompt(
  basePrompt: string,
  issues: string[],
  preserveFeatures: string[] = [],
): string {
  const issueLines =
    issues.length > 0
      ? issues.map((issue) => `* ${issue}`).join("\n")
      : "* product fidelity drift detected";

  const preserveLines =
    preserveFeatures.length > 0
      ? `\n\nPreserve exactly:\n${preserveFeatures.map((feature) => `* ${feature}`).join("\n")}`
      : "";

  return `${basePrompt.trim()}

The previous composite failed the product preservation safety check.

Issues detected:
${issueLines}

${PRODUCT_SURFACE_LOCK_SUMMARY}

Regenerate ONLY the scene (environment, lighting, shadows, reflections, composition).
The product cutout will be recomposited unchanged — do not generate or redraw the product.${preserveLines}`;
}

export function normalizeProductFidelityAttempt(
  value: unknown,
): ProductFidelityAttempt | null {
  if (!value || typeof value !== "object") return null;

  const attempt = value as Partial<ProductFidelityAttempt>;
  if (
    typeof attempt.attemptNumber !== "number" ||
    typeof attempt.src !== "string" ||
    typeof attempt.prompt !== "string"
  ) {
    return null;
  }

  const productMatchScore = normalizeProductMatchScore(
    attempt.productMatchScore,
  );
  if (!productMatchScore) return null;

  return {
    attemptNumber: attempt.attemptNumber,
    src: attempt.src,
    prompt: attempt.prompt,
    productMatchScore,
  };
}

export function normalizeProductFidelityMeta(
  value: unknown,
): ProductFidelityMeta | undefined {
  if (!value || typeof value !== "object") return undefined;

  const meta = value as Partial<ProductFidelityMeta>;
  if (typeof meta.bestScore !== "number") return undefined;

  return {
    retryCount:
      typeof meta.retryCount === "number"
        ? Math.max(0, Math.round(meta.retryCount))
        : 0,
    bestScore: Math.max(0, Math.min(100, Math.round(meta.bestScore))),
    allScores: Array.isArray(meta.allScores)
      ? meta.allScores
          .filter((score): score is number => typeof score === "number")
          .map((score) => Math.max(0, Math.min(100, Math.round(score))))
      : [],
    previousAttempts: Array.isArray(meta.previousAttempts)
      ? meta.previousAttempts
          .map(normalizeProductFidelityAttempt)
          .filter(
            (attempt): attempt is ProductFidelityAttempt => attempt !== null,
          )
      : [],
    fidelityWarning: meta.fidelityWarning === true,
  };
}

export function buildProductFidelityMeta(input: {
  retryCount: number;
  bestScore: number;
  allScores: number[];
  previousAttempts: ProductFidelityAttempt[];
}): ProductFidelityMeta {
  return {
    retryCount: input.retryCount,
    bestScore: input.bestScore,
    allScores: input.allScores,
    previousAttempts: input.previousAttempts,
    fidelityWarning: shouldWarnProductMatch(input.bestScore),
  };
}

export function fidelityRetrySummary(meta: ProductFidelityMeta): string {
  const tier = productMatchTier(meta.bestScore);
  const parts = [`Best match ${meta.bestScore}%`];

  if (meta.retryCount > 0) {
    parts.push(`${meta.retryCount} retr${meta.retryCount === 1 ? "y" : "ies"}`);
  }

  if (meta.fidelityWarning) {
    parts.push("similar fidelity");
  } else if (tier === "exact") {
    parts.push("exact fidelity");
  }

  return parts.join(" · ");
}

export type FidelityAttemptCandidate = {
  src: string;
  prompt: string;
  productMatchScore: ProductMatchScore;
  attemptNumber: number;
};

export function selectBestFidelityAttempt(
  attempts: FidelityAttemptCandidate[],
): FidelityAttemptCandidate | null {
  if (attempts.length === 0) return null;

  return attempts.reduce((best, current) =>
    current.productMatchScore.overallScore > best.productMatchScore.overallScore
      ? current
      : best,
  );
}

export function partitionFidelityAttempts(
  attempts: FidelityAttemptCandidate[],
  best: FidelityAttemptCandidate,
): {
  previousAttempts: ProductFidelityAttempt[];
  retryCount: number;
  allScores: number[];
} {
  const allScores = attempts.map(
    (attempt) => attempt.productMatchScore.overallScore,
  );

  const previousAttempts = attempts
    .filter((attempt) => attempt !== best)
    .map((attempt) => ({
      attemptNumber: attempt.attemptNumber,
      src: attempt.src,
      prompt: attempt.prompt,
      productMatchScore: attempt.productMatchScore,
    }));

  return {
    previousAttempts,
    retryCount: Math.max(0, attempts.length - 1),
    allScores,
  };
}
