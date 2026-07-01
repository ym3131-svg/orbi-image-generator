"use client";

import { ExtractionDiagnosticsSummary } from "@/components/ExtractionDiagnosticsSummary";
import {
  PRODUCT_IMAGE_ROLES,
  setPrimaryProductImage,
  setProductImageRole,
  toggleProductImageEnabled,
} from "@/lib/productImageAssets";
import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import type { ProductImage, ProductImageRole } from "@/lib/productMemory";
import {
  formatLastAnalyzed,
  productImageDisplaySrc,
} from "@/lib/productMemory";

type ProductAssetManagerProps = {
  productName: string;
  productImages: ProductImage[];
  confidence: number | null;
  lastAnalyzed: string;
  isReanalyzing: boolean;
  onImagesChange: (images: ProductImage[]) => void;
  onReanalyze: () => void;
  showExtractionDiagnostics?: boolean;
  analysisDiagnostics?: ProductAnalysisDiagnostics;
};

export function ProductAssetManager({
  productName,
  productImages,
  confidence,
  lastAnalyzed,
  isReanalyzing,
  onImagesChange,
  onReanalyze,
  showExtractionDiagnostics = false,
  analysisDiagnostics,
}: ProductAssetManagerProps) {
  const enabledCount = productImages.filter((image) => image.enabled !== false)
    .length;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-surface px-4 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[14px] font-medium text-foreground">
              Product Asset Manager
            </p>
            <p className="mt-1 text-[13px] text-secondary">
              Top-ranked enabled images become the product source of truth.
            </p>
          </div>
          <button
            type="button"
            onClick={onReanalyze}
            disabled={isReanalyzing || enabledCount === 0}
            className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isReanalyzing ? "Re-analyzing…" : "Re-run Analysis"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-muted">
          {confidence !== null && <span>{confidence}% confidence</span>}
          {lastAnalyzed && (
            <span>Last analyzed {formatLastAnalyzed(lastAnalyzed)}</span>
          )}
          <span>
            {enabledCount} of {productImages.length} images enabled
          </span>
        </div>
      </div>

      {showExtractionDiagnostics && (
        <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 px-4 py-4">
          <p className="mb-2 text-[13px] font-medium text-violet-200">
            Extraction Diagnostics
          </p>
          <ExtractionDiagnosticsSummary
            diagnostics={analysisDiagnostics?.extraction}
            downloadedImageCount={analysisDiagnostics?.downloadedImageCount}
          />
        </div>
      )}

      {productImages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-5 py-8 text-center">
          <p className="text-[13px] text-muted">
            No product images yet. Analyze a product URL or upload images
            manually.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {productImages.map((image) => {
            const disabled = image.enabled === false;
            return (
              <article
                key={image.id}
                className={`overflow-hidden rounded-xl border bg-card shadow-soft ${
                  disabled
                    ? "border-border opacity-60"
                    : image.isPrimary
                      ? "border-accent/40 ring-2 ring-accent/10"
                      : "border-border"
                }`}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={productImageDisplaySrc(image)}
                    alt={`${productName} ${image.role}`}
                    className="aspect-square w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                    {image.isPrimary && (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                        Primary
                      </span>
                    )}
                    <span className="rounded-full bg-surface/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-secondary">
                      Score {image.score}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
                      Role
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {PRODUCT_IMAGE_ROLES.map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() =>
                            onImagesChange(
                              setProductImageRole(productImages, image.id, role),
                            )
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                            image.role === role
                              ? "bg-accent-light text-accent"
                              : "bg-surface text-secondary hover:bg-hover"
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onImagesChange(
                          setPrimaryProductImage(productImages, image.id),
                        )
                      }
                      disabled={image.isPrimary}
                      className="rounded-lg border border-border px-3 py-2 text-[12px] font-medium text-secondary transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Set Primary
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onImagesChange(
                          toggleProductImageEnabled(productImages, image.id),
                        )
                      }
                      className="rounded-lg border border-border px-3 py-2 text-[12px] font-medium text-secondary transition-colors hover:bg-hover"
                    >
                      {disabled ? "Enable" : "Disable"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="text-[12px] leading-relaxed text-muted">
        Generation priority: primary image, then front, then angle. Disabled
        images are excluded from analysis and source-of-truth prompts.
      </p>
    </div>
  );
}

export type { ProductImageRole };
