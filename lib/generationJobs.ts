import type {
  AspectRatio,
  CreativeType,
  GenerationMode,
  OutputCount,
  OutputQuality,
} from "@/lib/promptGenerator";
import type { GenerationResultsSummary } from "@/lib/generationSummary";
import {
  normalizeGenerationMode,
  normalizeOutputCount,
} from "@/lib/promptGenerator";
import type { JobImage } from "@/lib/placeholderImages";
import {
  isDisplayableImageSrc,
  normalizeDisplayImageSrc,
} from "@/lib/imageUrl";
import { normalizeProductMatchScore } from "@/lib/productMatchScore";
import { averageProductMatchScore } from "@/lib/productMatchScore";
import { normalizeProductFidelityMeta } from "@/lib/productFidelityRetry";
import { normalizeBrandFidelityMeta } from "@/lib/brandFidelityRetry";
import { normalizeBrandMatchScore, averageBrandMatchScore, averageFinalScore } from "@/lib/brandMatchScore";
import { normalizeProductPreservation } from "@/lib/productPreservation";
import { normalizeLightingRealismScore } from "@/lib/lightingRealismScore";
import { normalizeReflectionRealismScore } from "@/lib/reflectionRealismScore";
import { normalizeEnvironmentalIntegrationScore } from "@/lib/environmentalIntegrationScore";
import { normalizeAestheticQualityScore } from "@/lib/aestheticQualityScore";
import type { ModelChoice } from "@/lib/providers";

export type { JobImage } from "@/lib/placeholderImages";

export type GenerationJobStatus = "generating" | "complete" | "failed";

export type GenerationJobAverageScores = {
  product?: number;
  brand?: number;
  final?: number;
  lighting?: number;
  reflection?: number;
  environmental?: number;
  aesthetic?: number;
};

export type GenerationJob = {
  id: string;
  timestamp: number;
  workspace: string;
  product: string;
  productNames?: string[];
  creativeType: CreativeType;
  preset: string | null;
  notes: string;
  quality: OutputQuality;
  aspectRatio: AspectRatio;
  outputCount: OutputCount;
  generationMode: GenerationMode;
  promptCount: number;
  prompts: string[];
  images: JobImage[];
  resultsSummary?: GenerationResultsSummary;
  status?: GenerationJobStatus;
  campaignType?: string;
  sceneBehavior?: string;
  referenceStrength?: string;
  provider?: ModelChoice;
  averageScores?: GenerationJobAverageScores;
};

export type GenerationJobInput = Omit<
  GenerationJob,
  "id" | "timestamp" | "promptCount"
>;

export type GenerationHistoryLogPayload = {
  id: string;
  product: string;
  workspace: string;
  outputs: number;
  timestamp: number;
  mode: string;
  provider?: string;
  status: GenerationJobStatus;
  campaignType?: string;
  sceneBehavior?: string;
  referenceStrength?: string;
};

const STORAGE_KEY = "orbi-generation-jobs";
const MAX_JOBS = 50;

function averageScoreFromImages(
  images: JobImage[],
  pick: (image: JobImage) => number | undefined,
): number | undefined {
  const scores = images
    .map((image) => pick(image))
    .filter((score): score is number => typeof score === "number");
  if (scores.length === 0) return undefined;
  return Math.round(
    scores.reduce((sum, score) => sum + score, 0) / scores.length,
  );
}

export function computeJobAverageScores(
  images: JobImage[],
): GenerationJobAverageScores {
  const product = averageProductMatchScore(images);
  const brand = averageBrandMatchScore(images);
  const final = averageFinalScore(images);
  const lighting = averageScoreFromImages(
    images,
    (image) => image.lightingRealismScore?.overallScore,
  );
  const reflection = averageScoreFromImages(
    images,
    (image) => image.reflectionRealismScore?.overallScore,
  );
  const environmental = averageScoreFromImages(
    images,
    (image) => image.environmentalIntegrationScore?.overallScore,
  );
  const aesthetic = averageScoreFromImages(
    images,
    (image) => image.aestheticQualityScore?.overallScore,
  );

  return {
    product: product ?? undefined,
    brand: brand ?? undefined,
    final: final ?? undefined,
    lighting,
    reflection,
    environmental,
    aesthetic,
  };
}

function normalizeJobStatus(value: unknown): GenerationJobStatus {
  if (value === "generating" || value === "failed") return value;
  return "complete";
}

function normalizeAverageScores(
  value: unknown,
): GenerationJobAverageScores | undefined {
  if (!value || typeof value !== "object") return undefined;
  const scores = value as GenerationJobAverageScores;
  const normalized: GenerationJobAverageScores = {};

  for (const key of [
    "product",
    "brand",
    "final",
    "lighting",
    "reflection",
    "environmental",
    "aesthetic",
  ] as const) {
    const score = scores[key];
    if (typeof score === "number" && Number.isFinite(score)) {
      normalized[key] = Math.max(0, Math.min(100, Math.round(score)));
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function normalizeJobImage(value: unknown): JobImage | null {
  if (!value || typeof value !== "object") return null;
  const image = value as JobImage & { imageUrl?: string };
  const src =
    typeof image.src === "string"
      ? normalizeDisplayImageSrc(image.src)
      : typeof image.imageUrl === "string"
        ? normalizeDisplayImageSrc(image.imageUrl)
        : "";
  const hasValidSrc = isDisplayableImageSrc(src);
  const hasError =
    typeof image.error === "string" && image.error.trim().length > 0;

  if (
    typeof image.id !== "string" ||
    (image.provider !== "openai" && image.provider !== "gemini") ||
    typeof image.prompt !== "string" ||
    typeof image.createdAt !== "number" ||
    typeof image.favorite !== "boolean" ||
    (!hasValidSrc && !hasError)
  ) {
    return null;
  }

  return {
    id: image.id,
    provider: image.provider,
    prompt: image.prompt,
    src,
    createdAt: image.createdAt,
    favorite: image.favorite,
    error: typeof image.error === "string" ? image.error : undefined,
    productMatchScore: normalizeProductMatchScore(image.productMatchScore),
    productFidelity: normalizeProductFidelityMeta(image.productFidelity),
    brandMatchScore: normalizeBrandMatchScore(image.brandMatchScore),
    brandFidelity: normalizeBrandFidelityMeta(image.brandFidelity),
    lightingRealismScore: normalizeLightingRealismScore(
      image.lightingRealismScore,
    ),
    reflectionRealismScore: normalizeReflectionRealismScore(
      image.reflectionRealismScore,
    ),
    environmentalIntegrationScore: normalizeEnvironmentalIntegrationScore(
      image.environmentalIntegrationScore,
    ),
    aestheticQualityScore: normalizeAestheticQualityScore(
      image.aestheticQualityScore,
    ),
    finalScore:
      typeof image.finalScore === "number"
        ? Math.max(0, Math.min(100, Math.round(image.finalScore)))
        : undefined,
    scoreAttempts: Array.isArray(image.scoreAttempts)
      ? image.scoreAttempts.filter(
          (attempt): attempt is NonNullable<typeof attempt> =>
            !!attempt &&
            typeof attempt === "object" &&
            typeof (attempt as { src?: string }).src === "string",
        )
      : undefined,
    productPreservation: normalizeProductPreservation(image.productPreservation),
  };
}

function isGenerationJob(value: unknown): value is GenerationJob {
  if (!value || typeof value !== "object") return false;
  const job = value as Partial<GenerationJob>;
  return (
    typeof job.id === "string" &&
    typeof job.timestamp === "number" &&
    typeof job.workspace === "string" &&
    typeof job.product === "string" &&
    typeof job.creativeType === "string" &&
    (job.preset === null || typeof job.preset === "string") &&
    typeof job.notes === "string" &&
    typeof job.quality === "string" &&
    typeof job.aspectRatio === "string" &&
    typeof job.promptCount === "number" &&
    Array.isArray(job.prompts) &&
    job.prompts.every((p) => typeof p === "string")
  );
}

function normalizeResultsSummary(
  value: unknown,
): GenerationResultsSummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const summary = value as Partial<GenerationResultsSummary>;
  if (
    typeof summary.generationType !== "string" ||
    typeof summary.outputCount !== "number" ||
    typeof summary.productName !== "string" ||
    typeof summary.isCampaign !== "boolean" ||
    !Array.isArray(summary.referenceDnaSummary)
  ) {
    return undefined;
  }

  return {
    generationType: summary.generationType,
    referenceStrength:
      typeof summary.referenceStrength === "string"
        ? summary.referenceStrength
        : undefined,
    sceneBehavior:
      typeof summary.sceneBehavior === "string"
        ? summary.sceneBehavior
        : undefined,
    outputCount: summary.outputCount,
    productName: summary.productName,
    referenceCount:
      typeof summary.referenceCount === "number"
        ? summary.referenceCount
        : undefined,
    referenceDnaSummary: summary.referenceDnaSummary.filter(
      (line): line is string => typeof line === "string",
    ),
    isCampaign: summary.isCampaign,
  };
}

function normalizeJob(job: GenerationJob): GenerationJob {
  const images = Array.isArray(job.images)
    ? job.images
        .map(normalizeJobImage)
        .filter((image): image is JobImage => image !== null)
    : [];

  return {
    ...job,
    outputCount: normalizeOutputCount(job.outputCount ?? job.promptCount),
    generationMode: normalizeGenerationMode(job.generationMode),
    resultsSummary: normalizeResultsSummary(job.resultsSummary),
    status: normalizeJobStatus(job.status),
    productNames: normalizeStringArray(job.productNames),
    campaignType:
      typeof job.campaignType === "string" ? job.campaignType : undefined,
    sceneBehavior:
      typeof job.sceneBehavior === "string" ? job.sceneBehavior : undefined,
    referenceStrength:
      typeof job.referenceStrength === "string"
        ? job.referenceStrength
        : undefined,
    provider:
      job.provider === "openai" ||
      job.provider === "gemini" ||
      job.provider === "both"
        ? job.provider
        : undefined,
    averageScores:
      normalizeAverageScores(job.averageScores) ??
      (images.length > 0 ? computeJobAverageScores(images) : undefined),
    images,
    promptCount: job.promptCount ?? job.prompts.length,
  };
}

function stripJobForStorage(job: GenerationJob): GenerationJob {
  const averageScores =
    job.averageScores ??
    (job.images.length > 0 ? computeJobAverageScores(job.images) : undefined);

  return {
    ...job,
    averageScores,
    images: [],
  };
}

function buildHistoryLogPayload(job: GenerationJob): GenerationHistoryLogPayload {
  return {
    id: job.id,
    product: job.product,
    workspace: job.workspace,
    outputs: job.promptCount || job.outputCount,
    timestamp: job.timestamp,
    mode: job.generationMode,
    provider: job.provider,
    status: normalizeJobStatus(job.status),
    campaignType: job.campaignType,
    sceneBehavior: job.sceneBehavior,
    referenceStrength: job.referenceStrength,
  };
}

export function loadGenerationJobs(): GenerationJob[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(isGenerationJob)
      .map(normalizeJob)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export function persistGenerationJobs(jobs: GenerationJob[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

function safePersistGenerationJobs(jobs: GenerationJob[]): void {
  const normalized = jobs.map(normalizeJob);

  try {
    persistGenerationJobs(normalized);
    return;
  } catch (error) {
    console.warn(
      "[history] full persist failed, saving metadata-only jobs",
      error,
    );
  }

  try {
    persistGenerationJobs(normalized.map(stripJobForStorage));
  } catch (error) {
    console.error("[history] metadata persist failed", error);
  }
}

export function createGenerationJob(
  input: GenerationJobInput,
): GenerationJob {
  return normalizeJob({
    ...input,
    id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    promptCount: input.prompts.length,
    images: input.images ?? [],
    status: input.status ?? "complete",
  });
}

export function createPendingGenerationJob(
  input: Omit<GenerationJobInput, "prompts" | "images" | "status"> & {
    prompts?: string[];
    images?: JobImage[];
  },
): GenerationJob {
  return createGenerationJob({
    ...input,
    prompts: input.prompts ?? [],
    images: input.images ?? [],
    status: "generating",
  });
}

function upsertGenerationJob(
  jobs: GenerationJob[],
  job: GenerationJob,
): GenerationJob[] {
  const normalized = normalizeJob(job);
  const without = jobs.filter((entry) => entry.id !== normalized.id);
  return [normalized, ...without]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_JOBS);
}

/**
 * Marks jobs stuck in "generating" as failed and returns the recovered list.
 * Intended for app mount: generation cannot survive a reload, so any job
 * still "generating" in storage was interrupted.
 */
export function recoverStrandedGenerationJobs(): GenerationJob[] {
  const jobs = loadGenerationJobs();
  const stranded = jobs.filter(isJobGenerating);
  if (stranded.length === 0) return jobs;

  console.warn(
    "[history] marking interrupted generations as failed",
    stranded.map((job) => job.id),
  );

  const recovered = jobs.map((job) =>
    isJobGenerating(job) ? { ...job, status: "failed" as const } : job,
  );
  safePersistGenerationJobs(recovered);
  return recovered;
}

export function saveGenerationHistory(job: GenerationJob): GenerationJob[] {
  const normalized = normalizeJob(job);
  const jobs = upsertGenerationJob(loadGenerationJobs(), normalized);
  console.log("[history] saving generation", buildHistoryLogPayload(normalized));
  safePersistGenerationJobs(jobs);
  return jobs;
}

/** @deprecated Use saveGenerationHistory */
export function addGenerationJob(job: GenerationJob): GenerationJob[] {
  return saveGenerationHistory(job);
}

export function updateGenerationJobs(
  updater: (jobs: GenerationJob[]) => GenerationJob[],
): GenerationJob[] {
  const jobs = updater(loadGenerationJobs())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_JOBS);
  safePersistGenerationJobs(jobs);
  return jobs;
}

export function toggleJobImageFavorite(
  jobId: string,
  imageId: string,
): GenerationJob[] {
  return updateGenerationJobs((jobs) =>
    jobs.map((job) =>
      job.id === jobId
        ? {
            ...job,
            images: job.images.map((image) =>
              image.id === imageId
                ? { ...image, favorite: !image.favorite }
                : image,
            ),
          }
        : job,
    ),
  );
}

export function formatJobTimestamp(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export function resolveJobAverageScores(
  job: GenerationJob,
): GenerationJobAverageScores | undefined {
  if (job.averageScores && Object.keys(job.averageScores).length > 0) {
    return job.averageScores;
  }
  if (job.images.length === 0) return undefined;
  return computeJobAverageScores(job.images);
}

export function isJobGenerating(job: GenerationJob): boolean {
  return normalizeJobStatus(job.status) === "generating";
}
