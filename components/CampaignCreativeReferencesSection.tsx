"use client";

import { ImageDropZone, ImageThumbnailGrid } from "@/components/ImageDropZone";
import {
  CAMPAIGN_IMAGE_ACCEPT,
  uploadCampaignImages,
} from "@/lib/campaignImageUpload";
import {
  STYLE_MERGE_INFLUENCE_OPTIONS,
  type StyleMergeInfluence,
} from "@/lib/campaignGeneration";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  CREATIVE_REFERENCE_ACCEPT,
  CREATIVE_REFERENCE_INFLUENCES,
  CREATIVE_REFERENCE_NEVER_INFLUENCES,
  finalizeCreativeReferences,
  mergeBrandImportCreativeReferences,
  MAX_CREATIVE_REFERENCES,
  type CreativeReferenceImage,
} from "@/lib/creativeReferences";
import {
  brandNameFromUrl,
  normalizeReferenceBrandWebsiteUrl,
  REFERENCE_BRAND_EXAMPLES,
  referenceBrandSummary,
  type CampaignReferenceBrand,
} from "@/lib/referenceBrand";
import { importReferenceBrand } from "@/lib/referenceBrandImport";
import type { ReferenceDna } from "@/lib/referenceDna";
import { normalizeReferenceDna } from "@/lib/referenceDna";
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

type ReferenceBrandAnalyzeStage =
  | "idle"
  | "starting"
  | "fetching"
  | "extracting"
  | "building-dna"
  | "done"
  | "failed";

const STAGE_LABELS: Record<
  Exclude<ReferenceBrandAnalyzeStage, "idle" | "failed">,
  string
> = {
  starting: "Analyzing reference brand…",
  fetching: "Fetching website…",
  extracting: "Extracting images…",
  "building-dna": "Building Brand DNA…",
  done: "Done",
};

function secondaryButtonClass(): string {
  return "inline-flex h-10 items-center justify-center rounded-xl border border-border/80 bg-surface/60 px-4 text-[14px] font-semibold text-foreground transition-all hover:bg-surface/90 disabled:cursor-not-allowed disabled:opacity-50";
}

function creativeReferenceDisplaySrc(image: CreativeReferenceImage): string {
  return image.localPath ?? image.url;
}

function SectionHeading({
  step,
  title,
  description,
}: {
  step: string;
  title: string;
  description?: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary/60">
        {step}
      </p>
      <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-foreground">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 text-[14px] leading-relaxed text-secondary">
          {description}
        </p>
      )}
    </div>
  );
}

function StatusLine({
  ok,
  label,
}: {
  ok: boolean;
  label: string;
}) {
  return (
    <p className={`text-[14px] ${ok ? "text-emerald-300" : "text-secondary/70"}`}>
      {ok ? "✓" : "○"} {label}
    </p>
  );
}

export function CampaignCreativeReferencesSection({
  sessionId,
  workspaceName,
  creativeReferences,
  onCreativeReferencesChange,
  referenceBrandUrl,
  onReferenceBrandUrlChange,
  referenceBrand,
  onReferenceBrandChange,
  onReferenceBrandRemove,
  onReferenceDnaChange,
  styleMergeInfluence,
  onStyleMergeInfluenceChange,
  openAiApiKey,
  geminiApiKey,
}: {
  sessionId: string;
  workspaceName: string;
  creativeReferences: CreativeReferenceImage[];
  onCreativeReferencesChange: Dispatch<SetStateAction<CreativeReferenceImage[]>>;
  referenceBrandUrl: string;
  onReferenceBrandUrlChange: (url: string) => void;
  referenceBrand: CampaignReferenceBrand | null;
  onReferenceBrandChange: (brand: CampaignReferenceBrand | null) => void;
  onReferenceBrandRemove: () => void;
  onReferenceDnaChange?: (dna: ReferenceDna) => void;
  styleMergeInfluence: StyleMergeInfluence;
  onStyleMergeInfluenceChange: (value: StyleMergeInfluence) => void;
  openAiApiKey?: string;
  geminiApiKey?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [analyzingBrand, setAnalyzingBrand] = useState(false);
  const [analyzeStage, setAnalyzeStage] =
    useState<ReferenceBrandAnalyzeStage>("idle");
  const [isChangingBrand, setIsChangingBrand] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisNotice, setAnalysisNotice] = useState<string | null>(null);
  const stageTimersRef = useRef<number[]>([]);

  const isBrandConfirmed = referenceBrand !== null && !isChangingBrand;

  const clearStageTimers = useCallback(() => {
    for (const timer of stageTimersRef.current) {
      window.clearTimeout(timer);
    }
    stageTimersRef.current = [];
  }, []);

  const startProgressTimers = useCallback(() => {
    clearStageTimers();
    setAnalyzeStage("starting");
    stageTimersRef.current = [
      window.setTimeout(() => setAnalyzeStage("fetching"), 400),
      window.setTimeout(() => setAnalyzeStage("extracting"), 1200),
      window.setTimeout(() => setAnalyzeStage("building-dna"), 2200),
    ];
  }, [clearStageTimers]);

  useEffect(() => () => clearStageTimers(), [clearStageTimers]);

  const handleUpload = useCallback(
    async (files: File[]) => {
      setUploading(true);
      setError(null);
      try {
        const remaining = MAX_CREATIVE_REFERENCES - creativeReferences.length;
        const batch = files.slice(0, remaining);
        const uploaded = await uploadCampaignImages(batch, {
          kind: "creative-references",
          sessionId,
          existingCount: creativeReferences.length,
        });
        onCreativeReferencesChange(
          finalizeCreativeReferences([
            ...creativeReferences,
            ...(uploaded.creativeReferences ?? []),
          ]),
        );
      } catch (uploadError) {
        setError(
          uploadError instanceof Error
            ? uploadError.message
            : "Campaign image upload failed.",
        );
      } finally {
        setUploading(false);
      }
    },
    [creativeReferences, onCreativeReferencesChange, sessionId],
  );

  const applyImportResult = useCallback(
    (
      trimmedUrl: string,
      result: Awaited<ReturnType<typeof importReferenceBrand>>,
    ) => {
      onReferenceBrandUrlChange(trimmedUrl);
      onReferenceBrandChange(result.referenceBrand);
      onCreativeReferencesChange((previous) =>
        mergeBrandImportCreativeReferences(previous, result.referenceImages),
      );

      if (result.referenceDna && onReferenceDnaChange) {
        onReferenceDnaChange(normalizeReferenceDna(result.referenceDna));
      }

      if (result.analysisWarning) {
        setAnalysisNotice(result.analysisWarning);
      } else if (!result.referenceBrand.brandDnaAvailable) {
        setAnalysisNotice(
          "⚠ Reference analysis unavailable.\nImages imported successfully.",
        );
      } else {
        setAnalysisNotice(null);
      }

      setIsChangingBrand(false);
      setAnalyzeStage("done");
      console.log("[brand-dna] frontend update", {
        brandName: result.referenceBrand.brandName,
        imageCount: result.referenceImages.length,
        brandDnaAvailable: result.referenceBrand.brandDnaAvailable,
        referenceDnaAvailable: result.referenceBrand.referenceDnaAvailable,
        analysisWarning: result.analysisWarning ?? null,
      });
    },
    [
      onCreativeReferencesChange,
      onReferenceBrandChange,
      onReferenceBrandUrlChange,
      onReferenceDnaChange,
    ],
  );

  const runReferenceBrandImport = useCallback(
    async (url: string, brandName?: string) => {
      const trimmedUrl = normalizeReferenceBrandWebsiteUrl(url);
      if (!trimmedUrl) {
        setError("Enter a brand website URL to analyze.");
        return;
      }

      const resolvedBrandName =
        brandName?.trim() || brandNameFromUrl(trimmedUrl);
      if (!resolvedBrandName) {
        setError("Could not determine brand name from URL.");
        return;
      }

      setAnalyzingBrand(true);
      setError(null);
      setAnalysisNotice(null);
      startProgressTimers();

      try {
        const result = await importReferenceBrand(
          trimmedUrl,
          resolvedBrandName,
          openAiApiKey,
          geminiApiKey,
        );

        applyImportResult(trimmedUrl, result);
      } catch (analyzeError) {
        clearStageTimers();
        setAnalyzeStage("failed");
        const message =
          analyzeError instanceof Error
            ? analyzeError.message
            : "Reference brand analysis failed.";
        console.log("[reference-brand] failed", message);
        setError(message);
      } finally {
        setAnalyzingBrand(false);
      }
    },
    [
      applyImportResult,
      clearStageTimers,
      geminiApiKey,
      openAiApiKey,
      startProgressTimers,
    ],
  );

  const handleAnalyzeBrandClick = useCallback(
    (url: string = referenceBrandUrl, brandName?: string) => {
      console.log("[reference-brand] button clicked");
      void runReferenceBrandImport(url, brandName);
    },
    [referenceBrandUrl, runReferenceBrandImport],
  );

  const handleExampleSelect = useCallback(
    (example: (typeof REFERENCE_BRAND_EXAMPLES)[number]) => {
      setIsChangingBrand(true);
      onReferenceBrandUrlChange(example.url);
      handleAnalyzeBrandClick(example.url, example.name);
    },
    [handleAnalyzeBrandClick, onReferenceBrandUrlChange],
  );

  const handleChangeReferenceBrand = useCallback(() => {
    setIsChangingBrand(true);
    onReferenceBrandChange(null);
    onCreativeReferencesChange((previous) =>
      previous.filter((image) => image.source !== "brand-import"),
    );
    setError(null);
    setAnalysisNotice(null);
    setAnalyzeStage("idle");
  }, [onCreativeReferencesChange, onReferenceBrandChange]);

  const handleRemoveReferenceBrand = useCallback(() => {
    setIsChangingBrand(false);
    setError(null);
    setAnalysisNotice(null);
    setAnalyzeStage("idle");
    onReferenceBrandRemove();
  }, [onReferenceBrandRemove]);

  const handleReanalyzeReferenceBrand = useCallback(() => {
    if (!referenceBrand) return;
    handleAnalyzeBrandClick(
      referenceBrand.websiteUrl,
      referenceBrand.brandName,
    );
  }, [handleAnalyzeBrandClick, referenceBrand]);

  const referenceBrandLabel = referenceBrand?.brandName ?? null;
  const brandImportImages =
    referenceBrand?.referenceImages ??
    creativeReferences.filter((image) => image.source === "brand-import");

  const progressLabel = analyzingBrand
    ? analyzeStage === "idle" ||
      analyzeStage === "failed" ||
      analyzeStage === "done"
      ? STAGE_LABELS.starting
      : STAGE_LABELS[analyzeStage]
    : null;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <SectionHeading
          step="1"
          title="Campaign Images"
          description="Optional reference photos that show how products should be photographed."
        />
        <ImageDropZone
          title="Campaign Images"
          subtitle="Drag and drop reference campaign photos"
          accent="purple"
          icon="upload"
          accept={CAMPAIGN_IMAGE_ACCEPT || CREATIVE_REFERENCE_ACCEPT}
          maxFiles={MAX_CREATIVE_REFERENCES}
          loading={uploading}
          disabled={creativeReferences.length >= MAX_CREATIVE_REFERENCES}
          onFiles={handleUpload}
        >
          {creativeReferences.length > 0 && (
            <div className="space-y-3 text-left">
              <p className="text-[14px] text-secondary">
                {creativeReferences.length} campaign image
                {creativeReferences.length !== 1 ? "s" : ""}
              </p>
              <ImageThumbnailGrid
                images={creativeReferences.map((image) => ({
                  id: image.id,
                  src: creativeReferenceDisplaySrc(image),
                  label: image.label,
                }))}
                onRemove={(id) => {
                  onCreativeReferencesChange(
                    creativeReferences.filter((image) => image.id !== id),
                  );
                }}
              />
            </div>
          )}
        </ImageDropZone>
      </section>

      <section className="space-y-4">
        <SectionHeading
          step="2"
          title="Reference Brand"
          description="Optional brand website — analyze their visual DNA without collecting campaign images manually."
        />
        <div className="rounded-xl border border-border/90 bg-surface/45 px-5 py-5 shadow-soft">
          {progressLabel && (
            <p className="mb-4 text-[14px] font-medium text-accent">
              {progressLabel}
            </p>
          )}

          {error && (
            <p className="mb-4 text-[13px] leading-relaxed text-red-300">
              {error}
            </p>
          )}

          {isBrandConfirmed ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-4">
                <p className="text-[15px] font-semibold text-foreground">
                  {referenceBrandSummary(referenceBrand)}
                </p>
                <p className="mt-1 text-[14px] text-secondary">
                  {referenceBrand.websiteUrl}
                </p>
                <div className="mt-3 space-y-1">
                  <StatusLine ok label="Reference brand imported" />
                  <StatusLine
                    ok={referenceBrand.imageCount > 0}
                    label={`${referenceBrand.imageCount} reference image${referenceBrand.imageCount !== 1 ? "s" : ""} found`}
                  />
                  <StatusLine
                    ok={referenceBrand.brandDnaAvailable}
                    label={
                      referenceBrand.brandDnaAvailable
                        ? "Brand DNA analyzed"
                        : "Brand DNA not analyzed"
                    }
                  />
                  {referenceBrand.referenceDnaAvailable && (
                    <StatusLine ok label="Reference DNA analyzed" />
                  )}
                </div>
              </div>

              {brandImportImages.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[13px] font-medium text-secondary">
                    Imported reference images
                  </p>
                  <ImageThumbnailGrid
                    images={brandImportImages.map((image) => ({
                      id: image.id,
                      src: creativeReferenceDisplaySrc(image),
                      label: image.label,
                    }))}
                  />
                </div>
              )}

              {analysisNotice && (
                <p className="whitespace-pre-line text-[13px] leading-relaxed text-amber-200">
                  {analysisNotice}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleReanalyzeReferenceBrand}
                  disabled={analyzingBrand}
                  className={secondaryButtonClass()}
                >
                  Re-analyze
                </button>
                <button
                  type="button"
                  onClick={handleChangeReferenceBrand}
                  disabled={analyzingBrand}
                  className={secondaryButtonClass()}
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={handleRemoveReferenceBrand}
                  disabled={analyzingBrand}
                  className={secondaryButtonClass()}
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <>
              {!referenceBrand && !referenceBrandUrl.trim() && !isChangingBrand && (
                <p className="mb-4 text-[14px] text-secondary">
                  No reference brand selected.
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="url"
                  value={referenceBrandUrl}
                  onChange={(event) => {
                    onReferenceBrandUrlChange(event.target.value);
                    if (referenceBrand) {
                      onReferenceBrandChange(null);
                    }
                  }}
                  placeholder="https://aesop.com"
                  className="min-w-0 flex-1 rounded-xl border border-secondary/50 bg-input/90 px-4 text-[16px] leading-none text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 h-[56px]"
                />
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    handleAnalyzeBrandClick();
                  }}
                  disabled={analyzingBrand || !referenceBrandUrl.trim()}
                  className="inline-flex h-[56px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white shadow-soft transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {analyzingBrand ? "Analyzing…" : "Analyze Brand"}
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {REFERENCE_BRAND_EXAMPLES.map((example) => (
                  <button
                    key={example.name}
                    type="button"
                    onClick={() => handleExampleSelect(example)}
                    disabled={analyzingBrand}
                    className="rounded-full border border-border/80 bg-surface/60 px-3.5 py-1.5 text-[13px] font-medium text-secondary transition-all hover:border-accent/40 hover:text-foreground disabled:opacity-50"
                  >
                    {example.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeading
          step="3"
          title="Style Merge"
          description="Blend your workspace brand with a reference brand. Campaign images add scene-specific direction when provided."
        />
        <div className="rounded-xl border border-border/90 bg-surface/45 px-5 py-5 shadow-soft">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border/70 bg-surface/30 px-4 py-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
                Current Workspace
              </p>
              <p className="mt-1 text-[16px] font-semibold text-foreground">
                {workspaceName}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-surface/30 px-4 py-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
                Reference
              </p>
              <p className="mt-1 text-[16px] font-semibold text-foreground">
                {referenceBrandLabel ?? "No reference brand selected."}
              </p>
            </div>
          </div>

          <SegmentedControl
            label="Influence"
            variant="tool"
            options={STYLE_MERGE_INFLUENCE_OPTIONS}
            value={styleMergeInfluence}
            onChange={onStyleMergeInfluenceChange}
            formatOption={(option) => `${option}%`}
            disabled={!referenceBrand}
            className="mt-5"
          />
          {!referenceBrand && (
            <p className="mt-2 text-[13px] text-white/65">
              Analyze a reference brand to enable style blending.
            </p>
          )}

          <p className="mt-5 text-[14px] leading-relaxed text-secondary">
            Generation combines{" "}
            <span className="font-medium text-foreground">Workspace Brand DNA</span>
            {" + "}
            <span className="font-medium text-foreground">Reference Brand DNA</span>
            {" + "}
            <span className="font-medium text-foreground">Reference Images</span>
            . Reference images and reference brand are both optional.
          </p>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border/70 bg-surface/20 px-4 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
            References influence
          </p>
          <ul className="mt-3 space-y-1.5 text-[15px] text-foreground">
            {CREATIVE_REFERENCE_INFLUENCES.map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-border/70 bg-surface/20 px-4 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
            References never influence
          </p>
          <ul className="mt-3 space-y-1.5 text-[15px] text-secondary/80">
            {CREATIVE_REFERENCE_NEVER_INFLUENCES.map((item) => (
              <li key={item}>✗ {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
