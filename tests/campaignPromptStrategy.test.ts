import { describe, expect, it } from "vitest";
import {
  referenceStrengthToPercent,
  resolveCampaignPromptStrategy,
  resolveReferenceInfluenceWeights,
  VARIATION_PRODUCT_PRESERVATION_WEIGHT,
} from "@/lib/campaignPromptStrategy";

describe("referenceStrengthToPercent", () => {
  it("maps every strength level to its percent", () => {
    expect(referenceStrengthToPercent("low")).toBe(25);
    expect(referenceStrengthToPercent("medium")).toBe(50);
    expect(referenceStrengthToPercent("high")).toBe(75);
    expect(referenceStrengthToPercent("very-high")).toBe(100);
  });
});

describe("resolveReferenceInfluenceWeights", () => {
  it("locks lighting and styling high for variations regardless of strength", () => {
    for (const percent of [25, 50, 75, 100]) {
      const weights = resolveReferenceInfluenceWeights({
        sceneBehavior: "variations",
        referenceStrengthPercent: percent,
      });
      expect(weights.lighting).toBe(90);
      expect(weights.styling).toBe(90);
      expect(weights.variation).toBeGreaterThanOrEqual(85);
    }
  });

  it("increases composition influence with strength for recreate", () => {
    const low = resolveReferenceInfluenceWeights({
      sceneBehavior: "recreate",
      referenceStrengthPercent: 25,
    });
    const high = resolveReferenceInfluenceWeights({
      sceneBehavior: "recreate",
      referenceStrengthPercent: 100,
    });
    expect(high.composition).toBeGreaterThan(low.composition);
    expect(high.variation).toBeLessThan(low.variation);
  });
});

describe("resolveCampaignPromptStrategy", () => {
  it("always locks product preservation at full weight", () => {
    const strategy = resolveCampaignPromptStrategy({
      sceneBehavior: "inspired",
      referenceStrength: "medium",
    });
    expect(strategy.productPreservationWeight).toBe(
      VARIATION_PRODUCT_PRESERVATION_WEIGHT,
    );
    expect(strategy.objectModificationWeight).toBe(0);
  });

  it("only enables recreate language for recreate at sufficient strength", () => {
    expect(
      resolveCampaignPromptStrategy({
        sceneBehavior: "recreate",
        referenceStrength: "high",
      }).includeRecreateLanguage,
    ).toBe(true);

    expect(
      resolveCampaignPromptStrategy({
        sceneBehavior: "inspired",
        referenceStrength: "very-high",
      }).includeRecreateLanguage,
    ).toBe(false);
  });

  it("disables camera transfer when camera influence is weak", () => {
    const weak = resolveCampaignPromptStrategy({
      sceneBehavior: "inspired",
      referenceStrength: "low",
    });
    expect(weak.includeCameraTransfer).toBe(false);

    const strong = resolveCampaignPromptStrategy({
      sceneBehavior: "recreate",
      referenceStrength: "very-high",
    });
    expect(strong.includeCameraTransfer).toBe(true);
  });
});
