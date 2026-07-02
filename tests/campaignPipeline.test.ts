import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_PIPELINE_ORDER,
  completeCampaignPipeline,
  createCampaignPipelineSteps,
  setCampaignPipelineStep,
} from "@/lib/campaignPipeline";

describe("campaign pipeline", () => {
  it("starts with all steps pending", () => {
    const steps = createCampaignPipelineSteps();
    for (const id of CAMPAIGN_PIPELINE_ORDER) {
      expect(steps[id]).toBe("pending");
    }
  });

  it("completes all prior steps when a later step becomes active", () => {
    const steps = setCampaignPipelineStep(
      createCampaignPipelineSteps(),
      "rendering-images",
      "active",
    );
    expect(steps["analyzing-products"]).toBe("complete");
    expect(steps["understanding-references"]).toBe("complete");
    expect(steps["building-scenes"]).toBe("complete");
    expect(steps["rendering-images"]).toBe("active");
    expect(steps["evaluating-results"]).toBe("pending");
  });

  it("completeCampaignPipeline marks everything complete", () => {
    const steps = completeCampaignPipeline(createCampaignPipelineSteps());
    for (const id of CAMPAIGN_PIPELINE_ORDER) {
      expect(steps[id]).toBe("complete");
    }
  });
});
