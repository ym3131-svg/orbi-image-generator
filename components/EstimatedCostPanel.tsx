"use client";

import { OPENAI_IMAGE_LIMIT } from "@/lib/openaiImageLimit";
import {
  COST_TIER_COUNTS,
  estimateGenerationCost,
  formatCost,
  getMissingProviders,
  type ProviderSettings,
} from "@/lib/providerSettings";
import type { ModelChoice } from "@/lib/providers/types";
import type { OutputCount } from "@/lib/promptGenerator";

export function EstimatedCostPanel({
  model,
  selectedCount,
  settings,
  openAiEnvConfigured,
}: {
  model: ModelChoice;
  selectedCount: OutputCount;
  settings: ProviderSettings;
  openAiEnvConfigured: boolean;
}) {
  const missing = getMissingProviders(model, settings, openAiEnvConfigured);

  return (
    <div className="mb-6 rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-medium text-secondary">
          Estimated Generation Cost
        </h3>
        {missing.length > 0 && (
          <span className="text-[12px] text-muted">
            {missing.join(" & ")} disconnected — placeholders are free
          </span>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {COST_TIER_COUNTS.map((count) => {
          const cost = estimateGenerationCost(
            count,
            model,
            settings,
            openAiEnvConfigured,
          );
          const selected = count === selectedCount;

          return (
            <div
              key={count}
              className={`rounded-lg border px-4 py-3.5 transition-all ${
                selected
                  ? "border-accent/50 bg-surface ring-1 ring-accent/30"
                  : "border-border bg-input hover:bg-hover"
              }`}
            >
              <p
                className={`text-[13px] font-medium ${
                  selected ? "text-accent" : "text-secondary"
                }`}
              >
                {count} images
              </p>
              <p className="mt-1 text-[20px] font-semibold tabular-nums tracking-[-0.02em] text-foreground">
                {formatCost(cost)}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-muted">
        Based on your cost-per-image settings. OpenAI bills up to{" "}
        {OPENAI_IMAGE_LIMIT} images per run; remaining slots use placeholders.
      </p>
    </div>
  );
}
