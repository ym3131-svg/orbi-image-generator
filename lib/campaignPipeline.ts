export type CampaignPipelineStepId =
  | "analyzing-products"
  | "understanding-references"
  | "building-scenes"
  | "rendering-images"
  | "evaluating-results";

export type CampaignPipelineStepStatus = "pending" | "active" | "complete";

export type CampaignPipelineSteps = Record<
  CampaignPipelineStepId,
  CampaignPipelineStepStatus
>;

export const CAMPAIGN_PIPELINE_ORDER: CampaignPipelineStepId[] = [
  "analyzing-products",
  "understanding-references",
  "building-scenes",
  "rendering-images",
  "evaluating-results",
];

export const CAMPAIGN_PIPELINE_LABELS: Record<CampaignPipelineStepId, string> =
  {
    "analyzing-products": "Analyzing products",
    "understanding-references": "Understanding references",
    "building-scenes": "Building scenes",
    "rendering-images": "Rendering images",
    "evaluating-results": "Evaluating results",
  };

export function createCampaignPipelineSteps(): CampaignPipelineSteps {
  return {
    "analyzing-products": "pending",
    "understanding-references": "pending",
    "building-scenes": "pending",
    "rendering-images": "pending",
    "evaluating-results": "pending",
  };
}

export function setCampaignPipelineStep(
  steps: CampaignPipelineSteps,
  stepId: CampaignPipelineStepId,
  status: CampaignPipelineStepStatus,
): CampaignPipelineSteps {
  const next = { ...steps, [stepId]: status };

  if (status === "active") {
    const index = CAMPAIGN_PIPELINE_ORDER.indexOf(stepId);
    for (let i = 0; i < index; i += 1) {
      const prior = CAMPAIGN_PIPELINE_ORDER[i]!;
      if (next[prior] !== "complete") {
        next[prior] = "complete";
      }
    }
  }

  return next;
}

export function completeCampaignPipeline(
  steps: CampaignPipelineSteps,
): CampaignPipelineSteps {
  return CAMPAIGN_PIPELINE_ORDER.reduce(
    (accumulator, stepId) => ({
      ...accumulator,
      [stepId]: "complete",
    }),
    { ...steps },
  );
}
