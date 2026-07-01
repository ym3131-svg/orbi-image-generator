import type { BrandMatchScore } from "@/lib/brandMatchScore";
import {
  BRAND_MATCH_RETRY_THRESHOLD,
  MATCH_QUALITY_EXCELLENT_THRESHOLD,
  normalizeBrandMatchScore,
} from "@/lib/brandMatchScore";
import { PRODUCT_SURFACE_LOCK_SUMMARY } from "@/lib/productSurfaceLock";

export const MAX_BRAND_FIDELITY_RETRIES = 2;

export type BrandFidelityAttempt = {
  attemptNumber: number;
  src: string;
  prompt: string;
  brandMatchScore: BrandMatchScore;
};

export type BrandFidelityMeta = {
  retryCount: number;
  bestScore: number;
  allScores: number[];
  previousAttempts: BrandFidelityAttempt[];
  fidelityWarning: boolean;
};

export function shouldRetryBrandMatch(score: number): boolean {
  return score < BRAND_MATCH_RETRY_THRESHOLD;
}

export function shouldWarnBrandMatch(score: number): boolean {
  return (
    score >= BRAND_MATCH_RETRY_THRESHOLD &&
    score < MATCH_QUALITY_EXCELLENT_THRESHOLD
  );
}

export function buildBrandFidelityRetryPrompt(
  basePrompt: string,
  issues: string[],
): string {
  const issueLines =
    issues.length > 0
      ? issues.map((issue) => `* ${issue}`).join("\n")
      : "* brand alignment drift detected";

  return `${basePrompt.trim()}

The previous image did not match the brand visual direction.

Issues:
${issueLines}

Match the reference brand's composition, lighting, mood, photography style, and luxury atmosphere.`;
}

export function normalizeBrandFidelityAttempt(
  value: unknown,
): BrandFidelityAttempt | null {
  if (!value || typeof value !== "object") return null;

  const attempt = value as Partial<BrandFidelityAttempt>;
  if (
    typeof attempt.attemptNumber !== "number" ||
    typeof attempt.src !== "string" ||
    typeof attempt.prompt !== "string"
  ) {
    return null;
  }

  const brandMatchScore = normalizeBrandMatchScore(attempt.brandMatchScore);
  if (!brandMatchScore) return null;

  return {
    attemptNumber: attempt.attemptNumber,
    src: attempt.src,
    prompt: attempt.prompt,
    brandMatchScore,
  };
}

export function normalizeBrandFidelityMeta(
  value: unknown,
): BrandFidelityMeta | undefined {
  if (!value || typeof value !== "object") return undefined;

  const meta = value as Partial<BrandFidelityMeta>;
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
          .map(normalizeBrandFidelityAttempt)
          .filter(
            (attempt): attempt is BrandFidelityAttempt => attempt !== null,
          )
      : [],
    fidelityWarning: meta.fidelityWarning === true,
  };
}

export function buildBrandFidelityMeta(input: {
  retryCount: number;
  bestScore: number;
  allScores: number[];
  previousAttempts: BrandFidelityAttempt[];
}): BrandFidelityMeta {
  return {
    retryCount: input.retryCount,
    bestScore: input.bestScore,
    allScores: input.allScores,
    previousAttempts: input.previousAttempts,
    fidelityWarning: shouldWarnBrandMatch(input.bestScore),
  };
}

export type BrandAttemptCandidate = {
  src: string;
  prompt: string;
  brandMatchScore: BrandMatchScore;
  attemptNumber: number;
};

export function selectBestBrandAttempt(
  attempts: BrandAttemptCandidate[],
): BrandAttemptCandidate | null {
  if (attempts.length === 0) return null;

  return attempts.reduce((best, current) =>
    current.brandMatchScore.brandScore > best.brandMatchScore.brandScore
      ? current
      : best,
  );
}

export function partitionBrandAttempts(
  attempts: BrandAttemptCandidate[],
  best: BrandAttemptCandidate,
): {
  previousAttempts: BrandFidelityAttempt[];
  retryCount: number;
  allScores: number[];
} {
  const allScores = attempts.map(
    (attempt) => attempt.brandMatchScore.brandScore,
  );

  const previousAttempts = attempts
    .filter((attempt) => attempt !== best)
    .map((attempt) => ({
      attemptNumber: attempt.attemptNumber,
      src: attempt.src,
      prompt: attempt.prompt,
      brandMatchScore: attempt.brandMatchScore,
    }));

  return {
    previousAttempts,
    retryCount: Math.max(0, attempts.length - 1),
    allScores,
  };
}

export function buildCombinedFidelityRetryPrompt(
  basePrompt: string,
  input: {
    productIssues?: string[];
    brandIssues?: string[];
    preserveFeatures?: string[];
    productRetryMode?: "preservation" | "photography";
  },
): string {
  const sections: string[] = [basePrompt.trim()];

  if (input.productIssues && input.productIssues.length > 0) {
    if (input.productRetryMode === "photography") {
      sections.push(
        `The previous photograph did not preserve the exact product.\n\nIssues detected:\n${input.productIssues.map((issue) => `* ${issue}`).join("\n")}\n\nRegenerate a real photograph of the exact same physical product shown in the reference images.\nDo not compositing, cutout, or background removal.\n${PRODUCT_SURFACE_LOCK_SUMMARY}\nPreserve proportions, colors, materials, textures, gloss, surface finish, gemstone appearance, pearl luster, construction, and distinguishing features.\nOnly change lighting, environment, composition, camera, styling, and atmosphere.`,
      );
    } else {
      sections.push(
        `The previous composite failed the product preservation safety check.\n\nIssues detected:\n${input.productIssues.map((issue) => `* ${issue}`).join("\n")}\n\nRegenerate ONLY the scene (environment, lighting, shadows, reflections, composition). The product cutout will be recomposited unchanged — do not generate or redraw the product.`,
      );
    }
  }

  if (input.brandIssues && input.brandIssues.length > 0) {
    sections.push(
      `The previous image did not match the brand visual direction.\n\nIssues:\n${input.brandIssues.map((issue) => `* ${issue}`).join("\n")}\n\nMatch the reference brand's composition, lighting, mood, photography style, and luxury atmosphere.`,
    );
  }

  if (input.preserveFeatures && input.preserveFeatures.length > 0) {
    sections.push(
      `Preserve exactly:\n${input.preserveFeatures.map((feature) => `* ${feature}`).join("\n")}`,
    );
  }

  return sections.join("\n\n");
}
