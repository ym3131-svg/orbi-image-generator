"use client";

import {
  CAMPAIGN_PIPELINE_LABELS,
  CAMPAIGN_PIPELINE_ORDER,
  type CampaignPipelineSteps,
  type CampaignPipelineStepStatus,
} from "@/lib/campaignPipeline";

function stepIcon(status: CampaignPipelineStepStatus): string {
  if (status === "complete") return "✓";
  if (status === "active") return "⏳";
  return "○";
}

function stepClass(status: CampaignPipelineStepStatus): string {
  if (status === "complete") return "text-emerald-400";
  if (status === "active") return "text-foreground";
  return "text-muted/50";
}

export function GenerationPipelinePanel({
  steps,
  embedded = false,
}: {
  steps: CampaignPipelineSteps;
  embedded?: boolean;
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-border/80 bg-surface/35 px-6 py-5 ${
        embedded ? "" : "mt-10"
      }`}
    >
      <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground/85">
        Generation Pipeline
      </p>
      <ul className="mt-4 space-y-2.5">
        {CAMPAIGN_PIPELINE_ORDER.map((stepId) => {
          const status = steps[stepId];
          return (
            <li
              key={stepId}
              className={`flex items-center gap-3 text-[14px] ${stepClass(status)}`}
            >
              <span className="w-5 shrink-0 text-center text-[13px] font-semibold">
                {stepIcon(status)}
              </span>
              <span className={status === "active" ? "font-semibold" : "font-medium"}>
                {CAMPAIGN_PIPELINE_LABELS[stepId]}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
