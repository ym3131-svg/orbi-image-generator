"use client";

import {
  estimateCampaignCost,
  formatCost,
  formatEstimatedRuntime,
  type CampaignCostEstimate,
} from "@/lib/campaignCostEstimate";
import type {
  CampaignGenerationSettings,
  CampaignType,
} from "@/lib/campaignGeneration";
import type { ProviderSettings } from "@/lib/providerSettings";

const CARD_TITLE =
  "text-[13px] font-bold uppercase tracking-[0.14em] text-foreground/85";

function EstimateRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex justify-between gap-4 text-[14px]">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function DeveloperBreakdown({ estimate }: { estimate: CampaignCostEstimate }) {
  return (
    <dl className="mt-4 space-y-2 border-t border-border/60 pt-4 text-[13px]">
      <EstimateRow
        label="Generation"
        value={formatCost(estimate.breakdown.generation)}
      />
      <EstimateRow
        label="Analysis"
        value={formatCost(estimate.breakdown.analysis)}
      />
      <EstimateRow
        label="Scoring"
        value={formatCost(estimate.breakdown.scoring)}
      />
      <EstimateRow
        label="Retries"
        value={formatCost(estimate.breakdown.retries)}
      />
    </dl>
  );
}

export function CampaignCostMeter({
  campaignType,
  productCount,
  referenceCount,
  referenceBrandPending,
  totalOutputs,
  settings,
  providerSettings,
  openAiEnvConfigured,
  developerModeEnabled = false,
}: {
  campaignType: CampaignType;
  productCount: number;
  referenceCount: number;
  referenceBrandPending: boolean;
  totalOutputs: number;
  settings: CampaignGenerationSettings;
  providerSettings: ProviderSettings;
  openAiEnvConfigured: boolean;
  developerModeEnabled?: boolean;
}) {
  if (productCount === 0) return null;

  const estimate = estimateCampaignCost({
    campaignType,
    productCount,
    referenceCount,
    referenceBrandPending,
    totalOutputs,
    settings,
    providerSettings,
    openAiEnvConfigured,
  });

  const outputsDisplay =
    campaignType === "collection-campaign"
      ? estimate.resultLabel
      : estimate.outputsLabel;

  return (
    <div className="rounded-xl border border-border/80 bg-surface/35 px-5 py-4">
      <p className={CARD_TITLE}>Campaign Estimate</p>

      <dl className="mt-4 space-y-2">
        <EstimateRow
          label="Products"
          value={estimate.productCount}
        />
        <EstimateRow
          label="References"
          value={estimate.referenceCount}
        />
        {campaignType === "product-campaign" && productCount > 1 ? (
          <>
            <EstimateRow
              label="Outputs per product"
              value={settings.outputsPerProduct}
            />
            <EstimateRow label="Estimated images" value={totalOutputs} />
          </>
        ) : (
          <EstimateRow label="Outputs" value={outputsDisplay} />
        )}
        <EstimateRow label="Provider" value={estimate.providerLabel} />
      </dl>

      <div className="mt-4 grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
            Estimated Cost
          </p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums tracking-[-0.02em] text-foreground">
            {formatCost(estimate.estimatedCost)}
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
            Estimated Runtime
          </p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums tracking-[-0.02em] text-foreground">
            {formatEstimatedRuntime(estimate.estimatedRuntimeSeconds)}
          </p>
        </div>
      </div>

      {developerModeEnabled && <DeveloperBreakdown estimate={estimate} />}
    </div>
  );
}

export function useCampaignCostEstimate(input: {
  campaignType: CampaignType;
  productCount: number;
  referenceCount: number;
  referenceBrandPending: boolean;
  totalOutputs: number;
  settings: CampaignGenerationSettings;
  providerSettings: ProviderSettings;
  openAiEnvConfigured: boolean;
}): CampaignCostEstimate | null {
  if (input.productCount === 0) return null;
  return estimateCampaignCost(input);
}

export function formatGenerateButtonEstimate(input: {
  totalOutputs: number;
  estimatedCost: number;
  isGenerating: boolean;
}): string {
  if (input.isGenerating) return "Generating…";
  if (input.totalOutputs <= 0) return "Generate";

  const cost = formatCost(input.estimatedCost);
  return `Generate ${input.totalOutputs} Image${input.totalOutputs !== 1 ? "s" : ""} (${cost})`;
}
