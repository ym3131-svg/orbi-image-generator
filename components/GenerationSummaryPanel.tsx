"use client";

import type { GenerationResultsSummary } from "@/lib/generationSummary";
import { useState } from "react";

function SummaryField({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-foreground">{value}</dd>
    </div>
  );
}

function PromptList({ prompts }: { prompts: string[] }) {
  return (
    <ol className="divide-y divide-divider border-t border-divider">
      {prompts.map((prompt, index) => (
        <li
          key={index}
          className="flex gap-4 px-8 py-5 text-[14px] leading-relaxed text-foreground"
        >
          <span className="shrink-0 tabular-nums text-[12px] font-medium text-muted">
            {String(index + 1).padStart(2, "0")}
          </span>
          <p className="whitespace-pre-wrap">{prompt}</p>
        </li>
      ))}
    </ol>
  );
}

export function GenerationSummaryPanel({
  prompts,
  summary,
  developerModeEnabled = false,
  panelRef,
  embedded = false,
}: {
  prompts: string[];
  summary: GenerationResultsSummary | null;
  developerModeEnabled?: boolean;
  panelRef?: React.RefObject<HTMLDivElement | null>;
  embedded?: boolean;
}) {
  const [promptsOpen, setPromptsOpen] = useState(false);

  if (prompts.length === 0 && !summary) return null;

  const displaySummary = summary ?? {
    generationType: "Generation",
    outputCount: prompts.length,
    productName: "—",
    referenceDnaSummary: [],
    isCampaign: false,
  };

  return (
    <div
      ref={panelRef}
      className={`overflow-hidden rounded-2xl border border-border bg-card shadow-card ${
        embedded ? "" : "mt-10"
      }`}
    >
      <div className="border-b border-divider px-8 py-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          Generation Summary
        </h3>
      </div>

      <dl className="grid gap-4 px-8 py-5 sm:grid-cols-2">
        <SummaryField
          label="Generation type"
          value={displaySummary.generationType}
        />
        {displaySummary.referenceStrength && (
          <SummaryField
            label="Reference strength"
            value={displaySummary.referenceStrength}
          />
        )}
        {displaySummary.sceneBehavior && (
          <SummaryField
            label="Scene behavior"
            value={displaySummary.sceneBehavior}
          />
        )}
        <SummaryField label="Output count" value={displaySummary.outputCount} />
        <SummaryField label="Product name" value={displaySummary.productName} />
        {typeof displaySummary.referenceCount === "number" && (
          <SummaryField
            label="Reference count"
            value={displaySummary.referenceCount}
          />
        )}
        {displaySummary.referenceBrandName && (
          <SummaryField
            label="Reference brand"
            value={
              displaySummary.styleMergeInfluence != null
                ? `${displaySummary.referenceBrandName} · ${displaySummary.styleMergeInfluence}%`
                : displaySummary.referenceBrandName
            }
          />
        )}
      </dl>

      {displaySummary.referenceDnaSummary.length > 0 && (
        <div className="border-t border-divider px-8 py-5">
          <p className="text-[12px] text-muted">Reference DNA summary</p>
          <ul className="mt-2 space-y-1.5 text-[14px] leading-relaxed text-foreground">
            {displaySummary.referenceDnaSummary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {developerModeEnabled && prompts.length > 0 && (
        <div className="border-t border-divider">
          <div className="border-b border-divider px-8 py-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
              Full prompts
            </p>
            <p className="mt-1 text-[12px] text-muted">
              Developer mode — {prompts.length} prompt
              {prompts.length !== 1 ? "s" : ""}
            </p>
          </div>
          <PromptList prompts={prompts} />
        </div>
      )}

      {!developerModeEnabled && prompts.length > 0 && (
        <div className="border-t border-divider">
          <button
            type="button"
            onClick={() => setPromptsOpen((open) => !open)}
            className="flex w-full items-center justify-between px-8 py-4 text-left transition-colors hover:bg-hover/40"
            aria-expanded={promptsOpen}
          >
            <span className="text-[14px] font-medium text-foreground">
              View Full Prompt
            </span>
            <span className="text-[12px] text-muted">
              {promptsOpen ? "Hide" : "Show"} · {prompts.length} prompt
              {prompts.length !== 1 ? "s" : ""}
            </span>
          </button>
          {promptsOpen && <PromptList prompts={prompts} />}
        </div>
      )}
    </div>
  );
}
