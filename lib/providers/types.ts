import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import {
  isDisplayableImageSrc,
  normalizeDisplayImageSrc,
} from "@/lib/imageUrl";

export type ProviderName = "openai" | "gemini";

export type ModelChoice = ProviderName | "both";

export type GenerateImagesInput = {
  prompts: string[];
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
  /** @deprecated Prefer productReferenceImageDataUrls + creativeReferenceImageDataUrls */
  referenceImageDataUrls?: string[];
  productReferenceImageDataUrls?: string[];
  creativeReferenceImageDataUrls?: string[];
};

export type ImageResult = {
  id: string;
  provider: ProviderName;
  prompt: string;
  src: string;
  createdAt: number;
};

export interface ImageProvider {
  readonly name: ProviderName;
  generateImages(input: GenerateImagesInput): Promise<ImageResult[]>;
}

export type ProviderCredentials = {
  openaiApiKey?: string;
  geminiApiKey?: string;
  geminiModelName?: string;
};

function createImageId(provider: ProviderName): string {
  return `${provider}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createImageResult(
  provider: ProviderName,
  prompt: string,
  src: string,
): ImageResult {
  const normalizedSrc = normalizeDisplayImageSrc(src);

  if (!isDisplayableImageSrc(normalizedSrc)) {
    throw new Error(
      `${provider} returned an invalid image URL for prompt: ${prompt.slice(0, 80)}`,
    );
  }

  return {
    id: createImageId(provider),
    provider,
    prompt,
    src: normalizedSrc,
    createdAt: Date.now(),
  };
}

export function modelRequiresOpenAi(model: ModelChoice): boolean {
  return model === "openai" || model === "both";
}

export function modelRequiresGemini(model: ModelChoice): boolean {
  return model === "gemini" || model === "both";
}

export function getMissingProviderKeys(
  model: ModelChoice,
  credentials: ProviderCredentials,
): ProviderName[] {
  const missing: ProviderName[] = [];
  if (modelRequiresOpenAi(model) && !credentials.openaiApiKey?.trim()) {
    missing.push("openai");
  }
  if (modelRequiresGemini(model) && !credentials.geminiApiKey?.trim()) {
    missing.push("gemini");
  }
  return missing;
}

export function assignPromptsToProviders(
  prompts: string[],
  model: ModelChoice,
): { provider: ProviderName; prompt: string }[] {
  if (model === "openai") {
    return prompts.map((prompt) => ({ provider: "openai", prompt }));
  }
  if (model === "gemini") {
    return prompts.map((prompt) => ({ provider: "gemini", prompt }));
  }

  const half = Math.floor(prompts.length / 2);

  return prompts.map((prompt, index) => ({
    provider: index < half ? "openai" : "gemini",
    prompt,
  }));
}

export function getProviderSplit(
  count: number,
  model: ModelChoice,
): { openai: number; gemini: number } | null {
  if (model !== "both") return null;

  const half = count / 2;
  return { openai: half, gemini: half };
}
