"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { CollectionCampaignBanner } from "@/components/CampaignCollectionUI";
import {
  SegmentedControl,
  SegmentedControlLabel,
} from "@/components/SegmentedControl";
import {
  DEFAULT_CAMPAIGN_SETTINGS,
  OUTPUTS_PER_PRODUCT_OPTIONS,
  SCENE_BEHAVIOR_OPTIONS,
  CAMPAIGN_PROVIDER_OPTIONS,
  PRODUCT_DETECTION_OPTIONS,
  productDetectionLabel,
  buildCampaignSummaryDisplay,
  type CampaignGenerationSettings,
  type ReferenceStrengthLevel,
  type SceneBehavior,
  type CampaignProviderPreference,
  type ProductDetectionMode,
  buildCampaignGenerationPlan,
  totalCampaignOutputs,
  resolveEffectiveCampaignType,
} from "@/lib/campaignGeneration";
import type { ProductGroup } from "@/lib/productGroups";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { CampaignReferenceBrand } from "@/lib/referenceBrand";
import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import type { ProviderSettings } from "@/lib/providerSettings";
import {
  campaignModelLabel,
  referenceStrengthSegmentLabel,
} from "@/lib/segmentedControlLabels";
import {
  CampaignCostMeter,
  formatGenerateButtonEstimate,
  useCampaignCostEstimate,
} from "@/components/CampaignCostMeter";

const CARD_TITLE =
  "text-[14px] font-bold uppercase tracking-[0.08em] text-white/90";

function SettingsCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-5 rounded-xl border border-border/80 bg-surface/35 px-5 py-5">
      <p className={CARD_TITLE}>{title}</p>
      {children}
    </div>
  );
}

function ReferenceStrengthControl({
  value,
  onChange,
}: {
  value: ReferenceStrengthLevel;
  onChange: (value: ReferenceStrengthLevel) => void;
}) {
  const options: ReferenceStrengthLevel[] = [
    "low",
    "medium",
    "high",
    "very-high",
  ];

  return (
    <SegmentedControl
      label="Reference strength"
      options={options}
      value={value}
      onChange={onChange}
      formatOption={referenceStrengthSegmentLabel}
    />
  );
}

function SceneBehaviorCards({
  value,
  onChange,
}: {
  value: SceneBehavior;
  onChange: (value: SceneBehavior) => void;
}) {
  return (
    <div>
      <SegmentedControlLabel>Scene behavior</SegmentedControlLabel>
      <div className="grid gap-3 sm:grid-cols-3">
        {SCENE_BEHAVIOR_OPTIONS.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              className={`relative min-h-[48px] rounded-xl border px-4 py-4 text-left transition-all ${
                selected
                  ? "border-white/35 bg-white/15 shadow-soft"
                  : "border-white/15 bg-white/5 hover:border-white/30"
              }`}
            >
              {selected && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white">
                  ✓
                </span>
              )}
              <p
                className={`pr-6 tracking-[-0.01em] ${
                  selected
                    ? "text-[16px] font-semibold text-white"
                    : "text-[15px] font-medium text-white/65"
                }`}
              >
                {option.title.toUpperCase()}
              </p>
              <p
                className={`mt-2 text-[13px] leading-relaxed ${
                  selected ? "text-white/80" : "text-white/50"
                }`}
              >
                {option.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProviderControl({
  value,
  onChange,
}: {
  value: CampaignProviderPreference;
  onChange: (value: CampaignProviderPreference) => void;
}) {
  return (
    <SegmentedControl
      label="Model"
      options={CAMPAIGN_PROVIDER_OPTIONS}
      value={value}
      onChange={onChange}
      formatOption={campaignModelLabel}
    />
  );
}

function ProductDetectionControl({
  value,
  onChange,
}: {
  value: ProductDetectionMode;
  onChange: (value: ProductDetectionMode) => void;
}) {
  return (
    <SegmentedControl
      label="Product detection"
      options={PRODUCT_DETECTION_OPTIONS}
      value={value}
      onChange={onChange}
      formatOption={productDetectionLabel}
    />
  );
}

function CampaignSummaryCard({
  summary,
}: {
  summary: ReturnType<typeof buildCampaignSummaryDisplay>;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-surface/35 px-5 py-4">
      <p className={CARD_TITLE}>Campaign Summary</p>
      <dl className="mt-4 space-y-2 text-[14px]">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Products</dt>
          <dd className="font-semibold text-foreground">{summary.productCount}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">References</dt>
          <dd className="font-semibold text-foreground">{summary.referenceCount}</dd>
        </div>
        {summary.referenceBrandName && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Reference brand</dt>
            <dd className="font-semibold text-foreground">
              {summary.referenceBrandName}
              {summary.styleMergeInfluence !== null &&
                ` · ${summary.styleMergeInfluence}%`}
            </dd>
          </div>
        )}
        {summary.outputsLabel !== null && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {summary.totalOutputsLabel
                ? "Outputs per product"
                : "Outputs"}
            </dt>
            <dd className="font-semibold text-foreground">{summary.outputsLabel}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4 border-t border-border/60 pt-4">
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
          Result
        </p>
        <p className="mt-1 text-[15px] font-semibold text-foreground">
          {summary.resultLabel}
        </p>
        {summary.totalOutputsLabel && (
          <p className="mt-2 text-[14px] text-secondary">
            Total outputs:{" "}
            <span className="font-semibold text-foreground">
              {summary.totalOutputsLabel}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export function CampaignGenerateSection({
  settings,
  onSettingsChange,
  productGroups,
  creativeReferences,
  referenceBrand = null,
  referenceBrandUrl = "",
  providerSettings,
  openAiEnvConfigured,
  developerModeEnabled = false,
  generationReadinessReady,
  generationReadinessMessage,
  isGenerating,
  onOpenSettings,
  onGenerate,
  onProductDetectionChange,
}: {
  settings: CampaignGenerationSettings;
  onSettingsChange: (settings: CampaignGenerationSettings) => void;
  productGroups: ProductGroup[];
  creativeReferences: CreativeReferenceImage[];
  referenceBrand?: CampaignReferenceBrand | null;
  referenceBrandUrl?: string;
  providerSettings: ProviderSettings;
  openAiEnvConfigured: boolean;
  developerModeEnabled?: boolean;
  generationReadinessReady: boolean;
  generationReadinessMessage?: string | null;
  isGenerating: boolean;
  onOpenSettings: () => void;
  onGenerate: () => void;
  onProductDetectionChange: (mode: ProductDetectionMode) => void;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const plan =
    productGroups.length > 0
      ? buildCampaignGenerationPlan({
          productGroups,
          creativeReferences,
          settings,
        })
      : null;

  const effectiveCampaignType =
    plan?.campaignType ??
    resolveEffectiveCampaignType(productGroups, settings);
  const totalOutputs = plan?.totalOutputs ?? 0;
  const productCount = productGroups.length;

  const summary = buildCampaignSummaryDisplay({
    campaignType: effectiveCampaignType,
    productCount,
    referenceCount: creativeReferences.length,
    referenceBrandName: referenceBrand?.brandName ?? null,
    styleMergeInfluence: settings.styleMergeInfluence,
    outputsPerProduct: settings.outputsPerProduct,
    totalOutputs,
  });

  const referenceBrandPending =
    referenceBrandUrl.trim().length > 0 && referenceBrand === null;

  const costEstimate = useCampaignCostEstimate({
    campaignType: effectiveCampaignType,
    productCount,
    referenceCount: creativeReferences.length,
    referenceBrandPending,
    totalOutputs,
    settings,
    providerSettings,
    openAiEnvConfigured,
  });

  const generateLabel = costEstimate
    ? formatGenerateButtonEstimate({
        totalOutputs,
        estimatedCost: costEstimate.estimatedCost,
        isGenerating,
      })
    : isGenerating
      ? "Generating…"
      : `Generate ${totalOutputs || settings.outputsPerProduct} Images`;

  return (
    <div className="space-y-7">
      {effectiveCampaignType === "collection-campaign" &&
        productGroups.length >= 2 && (
          <CollectionCampaignBanner
            productGroups={productGroups}
            outputsPerProduct={settings.outputsPerProduct}
            referenceCount={creativeReferences.length}
          />
        )}

      <SettingsCard title="Creative Direction">
        <div className="grid gap-6">
          <ReferenceStrengthControl
            value={settings.referenceStrength}
            onChange={(referenceStrength) =>
              onSettingsChange({ ...settings, referenceStrength })
            }
          />
          <SceneBehaviorCards
            value={settings.sceneBehavior}
            onChange={(sceneBehavior) =>
              onSettingsChange({ ...settings, sceneBehavior })
            }
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Output">
        <div className="grid gap-6 sm:grid-cols-2">
          <SegmentedControl
            label="Outputs per product"
            variant="tool"
            options={OUTPUTS_PER_PRODUCT_OPTIONS}
            value={settings.outputsPerProduct}
            onChange={(outputsPerProduct) =>
              onSettingsChange({ ...settings, outputsPerProduct })
            }
          />
          <SegmentedControl
            label="Aspect ratio"
            variant="tool"
            options={["1:1", "4:5", "16:9", "9:16"] as AspectRatio[]}
            value={settings.aspectRatio}
            onChange={(aspectRatio) =>
              onSettingsChange({ ...settings, aspectRatio })
            }
          />
          <SegmentedControl
            label="Quality"
            variant="tool"
            options={["2k", "4k"] as OutputQuality[]}
            value={settings.outputQuality}
            onChange={(outputQuality) =>
              onSettingsChange({ ...settings, outputQuality })
            }
            formatOption={(option) => option.toUpperCase()}
          />
        </div>
      </SettingsCard>

      <div className="overflow-hidden rounded-xl border border-border/80 bg-surface/35">
        <button
          type="button"
          onClick={() => setAdvancedOpen((open) => !open)}
          className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-white/5"
          aria-expanded={advancedOpen}
        >
          <span className={CARD_TITLE}>Advanced Settings</span>
          <span className="text-[13px] text-white/65">{advancedOpen ? "▲" : "▼"}</span>
        </button>
        {advancedOpen && (
          <div className="space-y-5 border-t border-border/60 px-5 py-5">
            <ProductDetectionControl
              value={settings.productDetection}
              onChange={onProductDetectionChange}
            />
            <ProviderControl
              value={settings.provider}
              onChange={(provider) =>
                onSettingsChange({ ...settings, provider })
              }
            />
            <div>
              <SegmentedControlLabel className="mb-3">
                Additional Direction (Optional)
              </SegmentedControlLabel>
              <textarea
                value={settings.notes}
                onChange={(event) =>
                  onSettingsChange({ ...settings, notes: event.target.value })
                }
                placeholder={`Examples:\n"More luxury."\n"Increase negative space."\n"Darker mood."`}
                className="h-[80px] w-full resize-none rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[15px] leading-relaxed text-foreground outline-none transition-all placeholder:text-white/40 focus:border-white/35 focus:ring-2 focus:ring-white/10"
              />
            </div>
          </div>
        )}
      </div>

      <CampaignSummaryCard summary={summary} />

      <CampaignCostMeter
        campaignType={effectiveCampaignType}
        productCount={productCount}
        referenceCount={creativeReferences.length}
        referenceBrandPending={referenceBrandPending}
        totalOutputs={totalOutputs}
        settings={settings}
        providerSettings={providerSettings}
        openAiEnvConfigured={openAiEnvConfigured}
        developerModeEnabled={developerModeEnabled}
      />

      {!generationReadinessReady && (
        <p className="text-[13px] text-red-300">
          {generationReadinessMessage ?? "Configure an image provider in Settings."}{" "}
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-medium underline underline-offset-2"
          >
            Provider Settings
          </button>
        </p>
      )}

      <button
        type="button"
        onClick={onGenerate}
        disabled={
          isGenerating ||
          productGroups.length === 0 ||
          !generationReadinessReady
        }
        className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-accent py-4 text-[15px] font-semibold tracking-[-0.01em] text-white shadow-soft transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {generateLabel}
      </button>
    </div>
  );
}

export { DEFAULT_CAMPAIGN_SETTINGS };
