import { describe, expect, it } from "vitest";
import {
  buildScoredAttempt,
  isCampaignCreativeType,
  partitionScoredAttempts,
  selectBestScoredAttempt,
  type ScoredGenerationAttempt,
} from "@/lib/generationScoring";

function attempt(
  attemptNumber: number,
  finalScore: number | null,
): ScoredGenerationAttempt {
  return { attemptNumber, src: `img-${attemptNumber}`, prompt: "p", finalScore };
}

describe("selectBestScoredAttempt", () => {
  it("returns null for no attempts", () => {
    expect(selectBestScoredAttempt([])).toBeNull();
  });

  it("picks the highest final score", () => {
    const best = selectBestScoredAttempt([
      attempt(1, 60),
      attempt(2, 92),
      attempt(3, 75),
    ]);
    expect(best?.attemptNumber).toBe(2);
  });

  it("treats null scores as lowest", () => {
    const best = selectBestScoredAttempt([attempt(1, null), attempt(2, 10)]);
    expect(best?.attemptNumber).toBe(2);
  });
});

describe("partitionScoredAttempts", () => {
  it("separates the best attempt and counts retries", () => {
    const attempts = [attempt(1, 60), attempt(2, 92)];
    const { previousAttempts, retryCount, allFinalScores } =
      partitionScoredAttempts(attempts, attempts[1]);
    expect(previousAttempts).toEqual([attempts[0]]);
    expect(retryCount).toBe(1);
    expect(allFinalScores).toEqual([60, 92]);
  });
});

describe("buildScoredAttempt", () => {
  it("weights product 60/40 over brand in the final score", () => {
    const scored = buildScoredAttempt({
      attemptNumber: 1,
      src: "img",
      prompt: "p",
      productMatchScore: {
        overallScore: 80,
        silhouetteScore: 80,
        materialScore: 80,
        colorScore: 80,
        featureScore: 80,
        issues: [],
        scoredAt: 1,
      },
      brandMatchScore: {
        brandScore: 60,
        compositionScore: 60,
        lightingScore: 60,
        moodScore: 60,
        photographyScore: 60,
        luxuryScore: 60,
        issues: [],
        scoredAt: 1,
      },
    });
    // 80 * 0.6 + 60 * 0.4 = 72
    expect(scored.finalScore).toBe(72);
  });

  it("uses realism average alone when no product/brand scores exist", () => {
    const scored = buildScoredAttempt({
      attemptNumber: 1,
      src: "img",
      prompt: "p",
      lightingRealismScore: {
        overallScore: 90,
        shadowConsistency: 90,
        reflectionConsistency: 90,
        exposureConsistency: 90,
        depthOfFieldConsistency: 90,
        colorTemperatureConsistency: 90,
        detectedLighting: {
          lightDirection: "",
          colorTemperature: "",
          shadowStrength: "",
          depthOfField: "",
          exposure: "",
          reflectionStyle: "",
        },
        issues: [],
        scoredAt: 1,
      },
    });
    expect(scored.finalScore).toBe(90);
  });
});

describe("isCampaignCreativeType", () => {
  it("only matches brand-campaign", () => {
    expect(isCampaignCreativeType("brand-campaign")).toBe(true);
    expect(isCampaignCreativeType("lifestyle")).toBe(false);
    expect(isCampaignCreativeType(undefined)).toBe(false);
  });
});
