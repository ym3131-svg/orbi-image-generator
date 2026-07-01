import {
  assignPromptsToProviders,
  type ModelChoice,
  type ProviderName,
} from "@/lib/providers";
import {
  isDisplayableImageSrc,
  isPlaceholderImageSrc,
  normalizeDisplayImageSrc,
} from "@/lib/imageUrl";
import type { ProductMatchScore } from "@/lib/productMatchScore";
import type { ProductFidelityMeta } from "@/lib/productFidelityRetry";
import type { BrandMatchScore } from "@/lib/brandMatchScore";
import type { BrandFidelityMeta } from "@/lib/brandFidelityRetry";
import type { ScoredGenerationAttempt } from "@/lib/generationScoring";
import type { LightingRealismScore } from "@/lib/lightingRealismScore";
import type { ReflectionRealismScore } from "@/lib/reflectionRealismScore";
import type { EnvironmentalIntegrationScore } from "@/lib/environmentalIntegrationScore";
import type { AestheticQualityScore } from "@/lib/aestheticQualityScore";
import type { ProductPreservationRecord } from "@/lib/productPreservation";
import type { JobImageProviderError } from "@/lib/providerErrors";
import { measureDisplayImageSize } from "@/lib/imageDisplayDimensions";

export type JobImage = {
  id: string;
  prompt: string;
  src: string;
  provider: ProviderName;
  createdAt: number;
  favorite: boolean;
  error?: string;
  providerError?: JobImageProviderError;
  productMatchScore?: ProductMatchScore;
  productFidelity?: ProductFidelityMeta;
  brandMatchScore?: BrandMatchScore;
  brandFidelity?: BrandFidelityMeta;
  lightingRealismScore?: LightingRealismScore;
  reflectionRealismScore?: ReflectionRealismScore;
  environmentalIntegrationScore?: EnvironmentalIntegrationScore;
  aestheticQualityScore?: AestheticQualityScore;
  finalScore?: number;
  scoreAttempts?: ScoredGenerationAttempt[];
  productPreservation?: ProductPreservationRecord;
};

const PROVIDER_PALETTES: Record<
  ProviderName,
  { from: string; to: string; accent: string }
> = {
  openai: { from: "#eff6ff", to: "#bfdbfe", accent: "#2563eb" },
  gemini: { from: "#ecfdf5", to: "#a7f3d0", accent: "#059669" },
};

function buildPlaceholderSvg(
  provider: ProviderName,
  promptNumber: number,
): string {
  const palette = PROVIDER_PALETTES[provider];
  const label = provider === "openai" ? "OpenAI" : "Gemini";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.from}" />
      <stop offset="100%" stop-color="${palette.to}" />
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)" />
  <circle cx="620" cy="180" r="120" fill="${palette.accent}" opacity="0.12" />
  <circle cx="180" cy="620" r="160" fill="${palette.accent}" opacity="0.1" />
  <rect x="120" y="280" width="560" height="320" rx="24" fill="white" opacity="0.55" />
  <text x="400" y="360" text-anchor="middle" font-family="system-ui, sans-serif" font-size="28" font-weight="600" fill="${palette.accent}">${label}</text>
  <text x="400" y="410" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" fill="#64748b">Placeholder Preview</text>
  <text x="400" y="470" text-anchor="middle" font-family="system-ui, sans-serif" font-size="56" font-weight="700" fill="#0f172a">${String(promptNumber).padStart(2, "0")}</text>
</svg>`;
}

function placeholderDataUrl(
  provider: ProviderName,
  promptNumber: number,
): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    buildPlaceholderSvg(provider, promptNumber),
  )}`;
}

/** Offline preview only — never use after a provider generation attempt. */
export function createSinglePlaceholderImage(
  provider: ProviderName,
  prompt: string,
  promptNumber: number,
): JobImage {
  return {
    id: `img-${Date.now()}-${promptNumber}-${Math.random().toString(36).slice(2, 7)}`,
    provider,
    prompt,
    src: placeholderDataUrl(provider, promptNumber),
    createdAt: Date.now(),
    favorite: false,
  };
}

export function createFailedJobImage(
  provider: ProviderName,
  prompt: string,
  promptNumber: number,
  error = "Image generation completed but no image was returned.",
  providerError?: JobImageProviderError,
): JobImage {
  return {
    id: `img-failed-${Date.now()}-${promptNumber}-${Math.random().toString(36).slice(2, 7)}`,
    provider,
    prompt,
    src: "",
    createdAt: Date.now(),
    favorite: false,
    error: providerError?.userMessage ?? error,
    providerError,
  };
}

export function jobImageFromResult(result: {
  id: string;
  provider: ProviderName;
  prompt: string;
  src: string;
  createdAt: number;
  productMatchScore?: ProductMatchScore;
  productFidelity?: ProductFidelityMeta;
  brandMatchScore?: BrandMatchScore;
  brandFidelity?: BrandFidelityMeta;
  finalScore?: number;
  scoreAttempts?: ScoredGenerationAttempt[];
  productPreservation?: ProductPreservationRecord;
}): JobImage {
  const src = normalizeDisplayImageSrc(result.src);

  if (!isDisplayableImageSrc(src) || isPlaceholderImageSrc(src)) {
    return createFailedJobImage(
      result.provider,
      result.prompt,
      0,
      "Image generation completed but no image was returned.",
    );
  }

  return {
    ...result,
    src,
    favorite: false,
    productMatchScore: result.productMatchScore,
    productFidelity: result.productFidelity,
    brandMatchScore: result.brandMatchScore,
    brandFidelity: result.brandFidelity,
    finalScore: result.finalScore,
    scoreAttempts: result.scoreAttempts,
    productPreservation: result.productPreservation,
  };
}

export function buildJobImagesFromIndex(
  prompts: string[],
  model: ModelChoice,
  resultsByIndex: Map<number, JobImage>,
  slotError?: (index: number) => string | undefined,
): JobImage[] {
  const assignments = assignPromptsToProviders(prompts, model);

  return assignments.map((assignment, index) => {
    const existing = resultsByIndex.get(index);
    if (existing) return existing;

    const error =
      slotError?.(index) ??
      "Image generation completed but no image was returned.";

    return createFailedJobImage(
      assignment.provider,
      assignment.prompt,
      index + 1,
      error,
    );
  });
}

export function downloadJobImage(image: JobImage, promptNumber: number): void {
  if (!isDisplayableImageSrc(image.src)) return;

  void measureDisplayImageSize(image.src).then((dimensions) => {
    console.log("[download] returned image", {
      id: image.id,
      provider: image.provider,
      promptNumber,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
    });

    const extension = image.src.startsWith("data:image/svg") ? "svg" : "png";
    const link = document.createElement("a");
    link.href = image.src;
    link.download = `orbi-${image.provider}-${String(promptNumber).padStart(2, "0")}.${extension}`;
    link.click();
  });
}

/** @deprecated Use buildJobImagesFromIndex. Kept for migration references. */
export function buildJobImagesWithResults(
  prompts: string[],
  model: ModelChoice,
  resultsByKey: Map<string, JobImage>,
): JobImage[] {
  const assignments = assignPromptsToProviders(prompts, model);
  const resultsByIndex = new Map<number, JobImage>();

  assignments.forEach((assignment, index) => {
    const key = `${assignment.provider}:${assignment.prompt}`;
    const existing = resultsByKey.get(key);
    if (existing) {
      resultsByIndex.set(index, existing);
    }
  });

  return buildJobImagesFromIndex(prompts, model, resultsByIndex);
}
