"use client";

import { matchQualityTier } from "@/lib/brandMatchScore";
import {
  formatJobTimestamp,
  isJobGenerating,
  resolveJobAverageScores,
  type GenerationJob,
} from "@/lib/generationJobs";
import { productMatchTier } from "@/lib/productMatchScore";
import {
  creativeTypeLabel,
  generationModeLabel,
} from "@/lib/workspaceModel";
import {
  matchQualityBadgeClasses,
  productMatchBadgeClasses,
} from "@/components/ImageGalleryPanel";
import { Spinner } from "@/components/ui";

export function RecentGenerationsPanel({
  jobs,
  activeJobId,
  isGenerating,
  onOpen,
}: {
  jobs: GenerationJob[];
  activeJobId: string | null;
  isGenerating: boolean;
  onOpen: (job: GenerationJob) => void;
}) {
  const recentJobs = [...jobs]
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )
    .slice(0, 3);

  return (
    <div className="mt-16">
      <div className="mb-6">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          Recent Generations
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Your generation history, saved locally in this browser.
        </p>
        {jobs.length > 0 && (
          <p className="mt-1 text-[12px] text-muted">
            Showing 3 most recent generations.
          </p>
        )}
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-5 py-8 text-center shadow-soft">
          <p className="text-[13px] text-muted">
            No generations yet. Run your first batch to see it here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {recentJobs.map((job) => {
            const averageScores = resolveJobAverageScores(job);
            const generating =
              isJobGenerating(job) ||
              (isGenerating && activeJobId === job.id);

            return (
            <button
              key={job.id}
              type="button"
              onClick={() => onOpen(job)}
              disabled={generating}
              className={`w-full rounded-xl border bg-card p-5 text-left transition-all hover:bg-hover ${
                activeJobId === job.id
                  ? "border-accent/30 ring-2 ring-accent/10"
                  : "border-border"
              } ${generating ? "cursor-default opacity-90" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-semibold tracking-[-0.02em] text-foreground">
                    {job.product}
                    <span className="font-normal text-muted"> · {job.workspace}</span>
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {formatJobTimestamp(job.timestamp)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {generating ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-light px-2.5 py-0.5 text-[11px] font-medium text-accent">
                      <Spinner className="h-3 w-3" />
                      Generating…
                    </span>
                  ) : (
                    <>
                  <span className="rounded-full bg-accent-light px-2.5 py-0.5 text-[11px] font-medium text-accent">
                    {job.outputCount} images
                  </span>
                  {job.images.length > 0 && (
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-secondary">
                      {job.images.length} image{job.images.length !== 1 ? "s" : ""}
                    </span>
                  )}
                  {averageScores?.product !== undefined && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${productMatchBadgeClasses(productMatchTier(averageScores.product))}`}
                    >
                      Avg Product {averageScores.product}%
                    </span>
                  )}
                  {averageScores?.brand !== undefined && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${matchQualityBadgeClasses(matchQualityTier(averageScores.brand))}`}
                    >
                      Avg Brand {averageScores.brand}%
                    </span>
                  )}
                  {averageScores?.final !== undefined && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${matchQualityBadgeClasses(matchQualityTier(averageScores.final))}`}
                    >
                      Avg Final {averageScores.final}%
                    </span>
                  )}
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                  {creativeTypeLabel(job.creativeType)}
                </span>
                {job.campaignType && (
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                    {job.campaignType}
                  </span>
                )}
                {job.sceneBehavior && (
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                    {job.sceneBehavior}
                  </span>
                )}
                {job.referenceStrength && (
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                    Ref {job.referenceStrength}
                  </span>
                )}
                {job.preset && (
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                    {job.preset}
                  </span>
                )}
                <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                  {job.aspectRatio}
                </span>
                <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                  {generationModeLabel(job.generationMode)}
                </span>
                {job.provider && (
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                    {job.provider}
                  </span>
                )}
                <span className="rounded-md bg-accent-light px-2 py-0.5 text-[11px] font-medium text-accent">
                  {job.quality.toUpperCase()}
                </span>
              </div>

              {job.notes && (
                <p className="mt-3 line-clamp-1 text-[12px] leading-relaxed text-muted">
                  {job.notes}
                </p>
              )}
            </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
