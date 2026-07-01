import type { ModelChoice } from "@/lib/providers/types";
import type { OutputCount } from "@/lib/promptGenerator";
import {
  DEFAULT_GEMINI_IMAGE_MODEL,
  migrateGeminiImageModel,
} from "@/lib/providers/geminiModels";
import { OPENAI_IMAGE_LIMIT } from "@/lib/openaiImageLimit";

export type ProviderName = "openai" | "gemini";

export type ProviderConfig = {
  apiKey: string;
  modelName: string;
  costPerImage: number;
};

export type ProviderSettings = Record<ProviderName, ProviderConfig>;

export const DEFAULT_OPENAI_MODEL = "gpt-image-1";
export const DEFAULT_GEMINI_MODEL = DEFAULT_GEMINI_IMAGE_MODEL;
export const DEFAULT_OPENAI_COST = 0.04;
export const DEFAULT_GEMINI_COST = 0.039;

const STORAGE_KEY = "orbi-provider-settings";

export const EMPTY_PROVIDER_SETTINGS: ProviderSettings = {
  openai: {
    apiKey: "",
    modelName: DEFAULT_OPENAI_MODEL,
    costPerImage: DEFAULT_OPENAI_COST,
  },
  gemini: {
    apiKey: "",
    modelName: DEFAULT_GEMINI_MODEL,
    costPerImage: DEFAULT_GEMINI_COST,
  },
};

function normalizeProviderConfig(
  value: unknown,
  defaults: ProviderConfig,
): ProviderConfig {
  if (!value || typeof value !== "object") {
    return { ...defaults };
  }

  const config = value as Partial<ProviderConfig>;
  return {
    apiKey: typeof config.apiKey === "string" ? config.apiKey : defaults.apiKey,
    modelName:
      typeof config.modelName === "string" && config.modelName.trim()
        ? config.modelName.trim()
        : defaults.modelName,
    costPerImage:
      typeof config.costPerImage === "number" && config.costPerImage >= 0
        ? config.costPerImage
        : defaults.costPerImage,
  };
}

function migrateLegacySettings(parsed: Record<string, unknown>): ProviderSettings {
  const settings = { ...EMPTY_PROVIDER_SETTINGS };

  if (typeof parsed.openaiApiKey === "string") {
    settings.openai.apiKey = parsed.openaiApiKey;
  }
  if (typeof parsed.geminiApiKey === "string") {
    settings.gemini.apiKey = parsed.geminiApiKey;
  }

  if (parsed.openai && typeof parsed.openai === "object") {
    settings.openai = normalizeProviderConfig(parsed.openai, settings.openai);
  }
  if (parsed.gemini && typeof parsed.gemini === "object") {
    settings.gemini = normalizeProviderConfig(parsed.gemini, settings.gemini);
    settings.gemini.modelName = migrateGeminiImageModel(settings.gemini.modelName);
  }

  return settings;
}

export function loadProviderSettings(): ProviderSettings {
  if (typeof window === "undefined") return { ...EMPTY_PROVIDER_SETTINGS };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_PROVIDER_SETTINGS };

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...EMPTY_PROVIDER_SETTINGS };
    }

    return migrateLegacySettings(parsed as Record<string, unknown>);
  } catch {
    return { ...EMPTY_PROVIDER_SETTINGS };
  }
}

export function saveProviderSettings(settings: ProviderSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function maskApiKey(key: string): string {
  if (!key.trim()) return "Not configured";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function isOpenAiConnected(
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): boolean {
  return openAiEnvConfigured || settings.openai.apiKey.trim().length > 0;
}

export function isGeminiConnected(settings: ProviderSettings): boolean {
  return settings.gemini.apiKey.trim().length > 0;
}

export function isProviderConnected(
  provider: ProviderName,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): boolean {
  return provider === "openai"
    ? isOpenAiConnected(settings, openAiEnvConfigured)
    : isGeminiConnected(settings);
}

export function getMissingProviders(
  model: ModelChoice,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): ProviderName[] {
  const missing: ProviderName[] = [];

  if (
    (model === "openai" || model === "both") &&
    !isOpenAiConnected(settings, openAiEnvConfigured)
  ) {
    missing.push("openai");
  }

  if (
    (model === "gemini" || model === "both") &&
    !isGeminiConnected(settings)
  ) {
    missing.push("gemini");
  }

  return missing;
}

export function formatCost(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function estimateGenerationCost(
  outputCount: OutputCount,
  model: ModelChoice,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): number {
  const openAiConnected = isOpenAiConnected(settings, openAiEnvConfigured);
  const geminiConnected = isGeminiConnected(settings);

  if (model === "openai") {
    const billable = openAiConnected
      ? Math.min(outputCount, OPENAI_IMAGE_LIMIT)
      : 0;
    return billable * settings.openai.costPerImage;
  }

  if (model === "gemini") {
    const billable = geminiConnected ? outputCount : 0;
    return billable * settings.gemini.costPerImage;
  }

  const half = outputCount / 2;
  const openAiBillable = openAiConnected
    ? Math.min(half, OPENAI_IMAGE_LIMIT)
    : 0;
  const geminiBillable = geminiConnected ? half : 0;

  return (
    openAiBillable * settings.openai.costPerImage +
    geminiBillable * settings.gemini.costPerImage
  );
}

export const COST_TIER_COUNTS: OutputCount[] = [6, 12, 24];
