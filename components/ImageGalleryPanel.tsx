"use client";

import { useState } from "react";
import {
  matchQualityEmoji,
  matchQualityLabel,
  matchQualityTier,
  type BrandMatchScore,
} from "@/lib/brandMatchScore";
import { looksPhotographic } from "@/lib/environmentalIntegrationScore";
import type { JobImage } from "@/lib/placeholderImages";
import { downloadJobImage } from "@/lib/placeholderImages";
import {
  isDisplayableImageSrc,
  summarizeImageSrc,
} from "@/lib/imageUrl";
import {
  formatProductMatchBadge,
  productMatchTier,
  productMatchTierEmoji,
  productMatchTierLabel,
  type ProductMatchScore,
} from "@/lib/productMatchScore";
import {
  buildProductPreservationStatus,
  EXACT_PRODUCT_SAFETY_CHECK_HINT,
  type ProductPreservationRecord,
} from "@/lib/productPreservation";
import type { ParsedProviderError } from "@/lib/providerErrors";
import type { ProviderName } from "@/lib/providers";
import { ProviderQuotaNotice } from "@/components/ProviderHealthPanel";
import {
  ChevronToggle,
  DownloadIcon,
  HeartIcon,
  Spinner,
} from "@/components/ui";

function providerDisplayLabel(provider: ProviderName): string {
  return provider === "openai" ? "OpenAI" : "Gemini";
}

function ProductPreservationBadge({
  preservation,
}: {
  preservation: ProductPreservationRecord;
}) {
  const status = buildProductPreservationStatus(preservation.safetyScore);

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-soft ${
        preservation.preserved
          ? "bg-emerald-500/90 text-white"
          : "bg-red-500/90 text-white"
      }`}
      title={status.detail}
    >
      {status.label}
    </span>
  );
}

export function matchQualityBadgeClasses(
  tier: ReturnType<typeof matchQualityTier>,
): string {
  if (tier === "excellent") {
    return "bg-emerald-500/90 text-white";
  }
  if (tier === "acceptable") {
    return "bg-amber-500/90 text-white";
  }
  return "bg-red-500/90 text-white";
}

function FinalScoreBadge({ score }: { score: number }) {
  const tier = matchQualityTier(score);

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-soft ${matchQualityBadgeClasses(tier)}`}
    >
      {matchQualityEmoji(tier)} Final {score}% {matchQualityLabel(tier)}
    </span>
  );
}

function BrandMatchBadge({ score }: { score: BrandMatchScore }) {
  const tier = matchQualityTier(score.brandScore);

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-soft ${matchQualityBadgeClasses(tier)}`}
    >
      {matchQualityEmoji(tier)} Brand {score.brandScore}% {matchQualityLabel(tier)}
    </span>
  );
}

export function productMatchBadgeClasses(tier: ReturnType<typeof productMatchTier>): string {
  if (tier === "exact") {
    return "bg-emerald-500/90 text-white";
  }
  if (tier === "similar") {
    return "bg-amber-500/90 text-white";
  }
  return "bg-red-500/90 text-white";
}

function ProductMatchBadge({ score }: { score: ProductMatchScore }) {
  const tier = productMatchTier(score.overallScore);

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-soft ${productMatchBadgeClasses(tier)}`}
      title={formatProductMatchBadge(score)}
    >
      {productMatchTierEmoji(tier)} {score.overallScore}%{" "}
      {productMatchTierLabel(tier)}
    </span>
  );
}

function GalleryImageCard({
  image,
  index,
  onToggleFavorite,
  developerModeEnabled = false,
}: {
  image: JobImage;
  index: number;
  onToggleFavorite: (imageId: string) => void;
  developerModeEnabled?: boolean;
}) {
  const [previousAttemptsOpen, setPreviousAttemptsOpen] = useState(false);
  const hasDisplayableSrc = isDisplayableImageSrc(image.src);
  const providerLabel = providerDisplayLabel(image.provider);
  const statusLabel =
    image.providerError?.statusLabel ??
    (image.error ? "Generation failed" : "No image returned");
  const previousAttempts =
    image.scoreAttempts ??
    image.productFidelity?.previousAttempts.map((attempt) => ({
      attemptNumber: attempt.attemptNumber,
      src: attempt.src,
      prompt: attempt.prompt,
      productMatchScore: attempt.productMatchScore,
      brandMatchScore: undefined,
      finalScore: attempt.productMatchScore.overallScore,
    })) ??
    [];
  const productScore =
    image.productFidelity?.bestScore ?? image.productMatchScore?.overallScore;
  const brandScore =
    image.brandFidelity?.bestScore ?? image.brandMatchScore?.brandScore;
  const photographicPresence = looksPhotographic(
    image.environmentalIntegrationScore,
  );

  return (
    <article className="group overflow-hidden rounded-xl border border-border bg-card shadow-soft transition-all hover:bg-hover">
      <div className="relative">
        {hasDisplayableSrc ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={`Prompt ${index + 1}`}
              className="aspect-square w-full object-cover"
              onLoad={(event) => {
                const element = event.currentTarget;
                console.log("[gallery] displayed image", {
                  id: image.id,
                  provider: image.provider,
                  width: element.naturalWidth,
                  height: element.naturalHeight,
                });
                console.log("[gallery] rendered image src", {
                  id: image.id,
                  src: summarizeImageSrc(image.src),
                });
              }}
              onError={() => {
                console.error("[gallery] image failed to render", {
                  id: image.id,
                  src: summarizeImageSrc(image.src),
                });
              }}
            />
          </>
        ) : (
          <div className="flex aspect-square items-center justify-center bg-red-500/5 p-6 text-center">
            <div className="space-y-2 text-left">
              <p className="text-[13px] font-medium text-red-300">
                Provider: {providerLabel}
              </p>
              <p className="text-[13px] text-red-400">Status: {statusLabel}</p>
              {developerModeEnabled && image.providerError?.rawMessage && (
                <details className="mt-2 rounded-lg border border-red-500/20 bg-black/10 px-3 py-2 text-left">
                  <summary className="cursor-pointer text-[11px] font-medium text-red-300/80">
                    Raw provider response
                  </summary>
                  <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-red-300/70">
                    {image.providerError.rawMessage}
                  </pre>
                </details>
              )}
            </div>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
              image.provider === "openai"
                ? "bg-accent-light text-accent"
                : "bg-emerald-500/10 text-emerald-400"
            }`}
          >
            {image.provider}
          </span>
          <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground shadow-soft">
            #{String(index + 1).padStart(2, "0")}
          </span>
          {image.productPreservation && (
            <ProductPreservationBadge preservation={image.productPreservation} />
          )}
          {typeof productScore === "number" &&
            image.productMatchScore &&
            image.productPreservation && (
              <span
                className="rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-medium text-muted shadow-soft"
                title={EXACT_PRODUCT_SAFETY_CHECK_HINT}
              >
                Safety {productScore}%
              </span>
            )}
          {typeof productScore === "number" &&
            image.productMatchScore &&
            !image.productPreservation && (
              <ProductMatchBadge score={image.productMatchScore} />
            )}
          {developerModeEnabled &&
            typeof image.productMatchScore?.realismScore === "number" && (
              <span className="rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-medium text-muted shadow-soft">
                Realism {image.productMatchScore.realismScore}%
              </span>
            )}
          {image.brandMatchScore && (
            <BrandMatchBadge score={image.brandMatchScore} />
          )}
          {typeof image.finalScore === "number" && (
            <FinalScoreBadge score={image.finalScore} />
          )}
          {photographicPresence === true && (
            <span className="rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-soft">
              ✓ Looks Photographic
            </span>
          )}
          {photographicPresence === false && (
            <span className="rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-soft">
              ⚠ Looks Pasted
            </span>
          )}
          {image.productFidelity?.fidelityWarning && (
            <span className="rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-soft">
              Fidelity warning
            </span>
          )}
          {!hasDisplayableSrc && (
            <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-400 shadow-soft">
              Error
            </span>
          )}
        </div>
        {hasDisplayableSrc && (
          <div className="absolute right-3 top-3 flex gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(image.id)}
              className={`rounded-lg p-2 shadow-soft transition-colors ${
                image.favorite
                  ? "bg-accent text-white"
                  : "bg-surface text-muted hover:text-accent"
              }`}
              aria-label={
                image.favorite ? "Remove favorite" : "Add favorite"
              }
            >
              <HeartIcon filled={image.favorite} />
            </button>
            <button
              type="button"
              onClick={() => downloadJobImage(image, index + 1)}
              className="rounded-lg bg-surface p-2 text-muted shadow-soft transition-colors hover:text-foreground"
              aria-label="Download image"
            >
              <DownloadIcon />
            </button>
          </div>
        )}
      </div>
      <div className="border-t border-border p-4">
        {(image.productPreservation ||
          typeof productScore === "number" ||
          typeof brandScore === "number" ||
          typeof image.finalScore === "number") && (
          <div className="mb-3 space-y-2">
            {image.productPreservation && (
              <p
                className={`text-[13px] font-medium ${
                  image.productPreservation.preserved
                    ? "text-emerald-300"
                    : "text-red-400"
                }`}
              >
                {
                  buildProductPreservationStatus(
                    image.productPreservation.safetyScore,
                  ).label
                }
              </p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-medium text-foreground">
              {typeof productScore === "number" && image.productPreservation && (
                <span title={EXACT_PRODUCT_SAFETY_CHECK_HINT}>
                  Safety check: {productScore}%
                </span>
              )}
              {typeof productScore === "number" && !image.productPreservation && (
                <span>Product Match: {productScore}%</span>
              )}
              {developerModeEnabled &&
                typeof image.productMatchScore?.realismScore === "number" && (
                  <span>Realism: {image.productMatchScore.realismScore}%</span>
                )}
              {typeof brandScore === "number" && (
                <span>Brand Match: {brandScore}%</span>
              )}
              {typeof image.finalScore === "number" && (
                <span>Final Score: {image.finalScore}%</span>
              )}
              {developerModeEnabled &&
                typeof image.lightingRealismScore?.overallScore ===
                  "number" && (
                  <span>
                    Lighting Realism: {image.lightingRealismScore.overallScore}%
                  </span>
                )}
              {developerModeEnabled &&
                typeof image.reflectionRealismScore?.overallScore ===
                  "number" && (
                  <span>
                    Reflection Realism:{" "}
                    {image.reflectionRealismScore.overallScore}%
                  </span>
                )}
              {developerModeEnabled &&
                typeof image.environmentalIntegrationScore?.overallScore ===
                  "number" && (
                  <span>
                    Environmental Integration:{" "}
                    {image.environmentalIntegrationScore.overallScore}%
                  </span>
                )}
            </div>
            {image.productFidelity && image.productFidelity.retryCount > 0 && (
              <p className="text-[12px] text-muted">
                {image.productPreservation
                  ? `Scene retries (safety check): ${image.productFidelity.retryCount}`
                  : `Product match retries: ${image.productFidelity.retryCount}`}
              </p>
            )}
            {image.brandFidelity && image.brandFidelity.retryCount > 0 && (
              <p className="text-[12px] text-muted">
                Brand retries: {image.brandFidelity.retryCount}
              </p>
            )}
            {(image.productFidelity?.fidelityWarning ||
              image.brandFidelity?.fidelityWarning) && (
              <p className="text-[12px] leading-relaxed text-amber-300">
                {image.productPreservation
                  ? "Accepted with warning — safety check detected minor compositing drift. Review before publishing."
                  : "Accepted with warning — review product or brand alignment before publishing."}
              </p>
            )}
            {image.productMatchScore?.issues.length ? (
              <ul className="space-y-1 text-[12px] leading-relaxed text-secondary">
                {image.productMatchScore.issues.map((issue) => (
                  <li key={`product-${issue}`}>
                    • {image.productPreservation ? "Safety" : "Product"}: {issue}
                  </li>
                ))}
              </ul>
            ) : null}
            {image.brandMatchScore?.issues.length ? (
              <ul className="space-y-1 text-[12px] leading-relaxed text-secondary">
                {image.brandMatchScore.issues.map((issue) => (
                  <li key={`brand-${issue}`}>• Brand: {issue}</li>
                ))}
              </ul>
            ) : null}
            {developerModeEnabled &&
            image.environmentalIntegrationScore?.issues.length ? (
              <ul className="space-y-1 text-[12px] leading-relaxed text-secondary">
                {image.environmentalIntegrationScore.issues.map((issue) => (
                  <li key={`integration-${issue}`}>• Integration: {issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        {previousAttempts.length > 0 && (
          <div className="mb-3 overflow-hidden rounded-lg border border-border bg-surface">
            <button
              type="button"
              onClick={() => setPreviousAttemptsOpen((current) => !current)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-hover"
            >
              <span className="text-[12px] font-medium text-secondary">
                Previous Attempts ({previousAttempts.length})
              </span>
              <ChevronToggle open={previousAttemptsOpen} />
            </button>
            {previousAttemptsOpen && (
              <div className="space-y-3 border-t border-divider p-3">
                {previousAttempts.map((attempt) => (
                  <div
                    key={`${attempt.attemptNumber}-${attempt.src.slice(0, 24)}`}
                    className="overflow-hidden rounded-lg border border-border bg-card"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={attempt.src}
                      alt={`Attempt ${attempt.attemptNumber}`}
                      className="aspect-square w-full object-cover opacity-80"
                    />
                    <div className="space-y-1 p-3">
                      <p className="text-[12px] font-medium text-foreground">
                        Attempt {attempt.attemptNumber} · Discarded
                        {typeof attempt.productMatchScore?.overallScore ===
                          "number" &&
                          ` · Product ${attempt.productMatchScore.overallScore}%`}
                        {typeof attempt.brandMatchScore?.brandScore ===
                          "number" &&
                          ` · Brand ${attempt.brandMatchScore.brandScore}%`}
                        {typeof attempt.finalScore === "number" &&
                          ` · Final ${attempt.finalScore}%`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="line-clamp-3 text-[12px] leading-relaxed text-muted">
          {image.prompt}
        </p>
      </div>
    </article>
  );
}

export function ImageGalleryPanel({
  images,
  onToggleFavorite,
  isLoading,
  progress,
  error,
  notice,
  quotaError,
  developerModeEnabled = false,
  embedded = false,
}: {
  images: JobImage[];
  onToggleFavorite: (imageId: string) => void;
  isLoading?: boolean;
  progress?: { current: number; total: number };
  error?: string | null;
  notice?: string | null;
  quotaError?: ParsedProviderError | null;
  developerModeEnabled?: boolean;
  embedded?: boolean;
}) {
  if (!isLoading && images.length === 0 && !error && !notice) return null;

  const progressPercent =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-border bg-card shadow-card ${
        embedded ? "" : "mt-10"
      }`}
    >
      <div className="border-b border-divider px-8 py-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          Image Gallery
        </h3>
        <p className="mt-1.5 text-[14px] text-secondary/80">
          {isLoading && progress
            ? `Generating image ${progress.current} of ${progress.total}…`
            : `${images.length} image${images.length !== 1 ? "s" : ""} in this job.`}
        </p>
        {isLoading && progress && (
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {quotaError ? (
        <div className="border-b border-red-500/20 px-8 py-4">
          <ProviderQuotaNotice
            parsed={quotaError}
            developerModeEnabled={developerModeEnabled}
          />
        </div>
      ) : (
        error && (
          <div className="border-b border-red-500/20 bg-red-500/10 px-8 py-4">
            <p className="text-[13px] leading-relaxed text-red-400">{error}</p>
          </div>
        )
      )}

      {notice && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-8 py-4 text-[13px] leading-relaxed text-amber-300">
          {notice}
        </div>
      )}

      <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <GalleryImageCard
            key={image.id}
            image={image}
            index={index}
            onToggleFavorite={onToggleFavorite}
            developerModeEnabled={developerModeEnabled}
          />
        ))}

        {isLoading &&
          progress &&
          progress.current < progress.total &&
          Array.from({ length: progress.total - images.length }).map((_, i) => (
            <div
              key={`loading-${i}`}
              className="overflow-hidden rounded-xl border border-dashed border-border bg-surface"
            >
              <div className="flex aspect-square items-center justify-center">
                <div className="flex flex-col items-center gap-2 text-muted">
                  <Spinner className="h-5 w-5" />
                  <span className="text-[12px]">Generating…</span>
                </div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
