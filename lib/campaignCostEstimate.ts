import {
  campaignProviderLabel,
  resolveCampaignProviderModel,
  type CampaignGenerationSettings,
  type CampaignProviderPreference,
  type CampaignType,
} from "@/lib/campaignGeneration";
import { OPENAI_IMAGE_LIMIT } from "@/lib/openaiImageLimit";
import {
  formatCost,
  isGeminiConnected,
  isOpenAiConnected,
  type ProviderSettings,
} from "@/lib/providerSettings";
import type { ModelChoice } from "@/lib/providers/types";

export type CampaignCostRates = {
  productAnalysis: number;
  referenceAnalysis: number;
  referenceBrandAnalysis: number;
  scoringPerOutput: number;
  retryMultiplier: number;
  secondsPerProductAnalysis: number;
  secondsPerReferenceAnalysis: number;
  secondsPerReferenceBrandAnalysis: number;
  secondsPerImageOpenAi: number;
  secondsPerImageGemini: number;
  secondsPerImageBoth: number;
  secondsPerScoring: number;
  analysisBaseSeconds: number;
};

export const DEFAULT_CAMPAIGN_COST_RATES: CampaignCostRates = {
  productAnalysis: 0.008,
  referenceAnalysis: 0.012,
  referenceBrandAnalysis: 0.015,
  scoringPerOutput: 0.004,
  retryMultiplier: 1.12,
  secondsPerProductAnalysis: 2.5,
  secondsPerReferenceAnalysis: 1.2,
  secondsPerReferenceBrandAnalysis: 9,
  secondsPerImageOpenAi: 5.5,
  secondsPerImageGemini: 4.2,
  secondsPerImageBoth: 4.8,
  secondsPerScoring: 1.8,
  analysisBaseSeconds: 3,
};

export type CampaignCostEstimateInput = {
  campaignType: CampaignType;
  productCount: number;
  referenceCount: number;
  referenceBrandPending: boolean;
  totalOutputs: number;
  settings: CampaignGenerationSettings;
  providerSettings: ProviderSettings;
  openAiEnvConfigured: boolean;
  rates?: Partial<CampaignCostRates>;
};

export type CampaignCostBreakdown = {
  generation: number;
  analysis: number;
  scoring: number;
  retries: number;
};

export type CampaignCostEstimate = {
  productCount: number;
  referenceCount: number;
  totalOutputs: number;
  outputsLabel: string;
  resultLabel: string;
  provider: CampaignProviderPreference;
  providerLabel: string;
  resolvedModel: ModelChoice;
  estimatedCost: number;
  estimatedRuntimeSeconds: number;
  breakdown: CampaignCostBreakdown;
};

function mergeRates(rates?: Partial<CampaignCostRates>): CampaignCostRates {
  return { ...DEFAULT_CAMPAIGN_COST_RATES, ...rates };
}

function billableImageCount(
  outputCount: number,
  model: ModelChoice,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): { openai: number; gemini: number; total: number } {
  const openAiConnected = isOpenAiConnected(settings, openAiEnvConfigured);
  const geminiConnected = isGeminiConnected(settings);
  const count = Math.max(0, outputCount);

  if (model === "openai") {
    const openai = openAiConnected ? Math.min(count, OPENAI_IMAGE_LIMIT) : 0;
    return { openai, gemini: 0, total: openai };
  }

  if (model === "gemini") {
    const gemini = geminiConnected ? count : 0;
    return { openai: 0, gemini, total: gemini };
  }

  const half = count / 2;
  const openai = openAiConnected ? Math.min(half, OPENAI_IMAGE_LIMIT) : 0;
  const gemini = geminiConnected ? half : 0;
  return { openai, gemini, total: openai + gemini };
}

function generationCost(
  outputCount: number,
  model: ModelChoice,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): number {
  const billable = billableImageCount(
    outputCount,
    model,
    settings,
    openAiEnvConfigured,
  );
  return (
    billable.openai * settings.openai.costPerImage +
    billable.gemini * settings.gemini.costPerImage
  );
}

function secondsPerImage(
  model: ModelChoice,
  rates: CampaignCostRates,
): number {
  if (model === "openai") return rates.secondsPerImageOpenAi;
  if (model === "gemini") return rates.secondsPerImageGemini;
  return rates.secondsPerImageBoth;
}

function buildOutputLabels(input: {
  campaignType: CampaignType;
  productCount: number;
  totalOutputs: number;
  outputsPerProduct: number;
}): { outputsLabel: string; resultLabel: string } {
  if (input.campaignType === "collection-campaign") {
    return {
      outputsLabel:
        input.outputsPerProduct === 1
          ? `${input.totalOutputs} image${input.totalOutputs !== 1 ? "s" : ""}`
          : `${input.outputsPerProduct} per product`,
      resultLabel: `${input.totalOutputs} image${input.totalOutputs !== 1 ? "s" : ""}`,
    };
  }

  return {
    outputsLabel: String(input.outputsPerProduct),
    resultLabel:
      input.productCount > 1
        ? `${input.outputsPerProduct} per product`
        : `${input.totalOutputs} campaign image${input.totalOutputs !== 1 ? "s" : ""}`,
  };
}

export function formatEstimatedRuntime(seconds: number): string {
  const rounded = Math.max(1, Math.round(seconds));
  if (rounded < 60) return `~${rounded} sec`;
  const minutes = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  if (remainder === 0) return `~${minutes} min`;
  return `~${minutes} min ${remainder} sec`;
}

export function estimateCampaignCost(
  input: CampaignCostEstimateInput,
): CampaignCostEstimate {
  const rates = mergeRates(input.rates);
  const openAiConnected = isOpenAiConnected(
    input.providerSettings,
    input.openAiEnvConfigured,
  );
  const geminiConnected = isGeminiConnected(input.providerSettings);
  const resolvedModel = resolveCampaignProviderModel(input.settings.provider, {
    openAiConnected,
    geminiConnected,
  });

  const productCount = Math.max(0, input.productCount);
  const referenceCount = Math.max(0, input.referenceCount);
  const totalOutputs = Math.max(0, input.totalOutputs);

  const generationBase = generationCost(
    totalOutputs,
    resolvedModel,
    input.providerSettings,
    input.openAiEnvConfigured,
  );
  const retryPremium = generationBase * (rates.retryMultiplier - 1);

  const productAnalysisCost = productCount * rates.productAnalysis;
  const referenceAnalysisCost = referenceCount * rates.referenceAnalysis;
  const referenceBrandCost = input.referenceBrandPending
    ? rates.referenceBrandAnalysis
    : 0;
  const analysisCost =
    productAnalysisCost + referenceAnalysisCost + referenceBrandCost;

  const scoringCost = totalOutputs * rates.scoringPerOutput;

  const breakdown: CampaignCostBreakdown = {
    generation: generationBase,
    analysis: analysisCost,
    scoring: scoringCost,
    retries: retryPremium,
  };

  const estimatedCost =
    breakdown.generation +
    breakdown.analysis +
    breakdown.scoring +
    breakdown.retries;

  let analysisSeconds = 0;
  if (productCount > 0) {
    analysisSeconds += rates.analysisBaseSeconds;
    analysisSeconds += productCount * rates.secondsPerProductAnalysis;
  }
  if (referenceCount > 0) {
    analysisSeconds += rates.analysisBaseSeconds * 0.6;
    analysisSeconds += referenceCount * rates.secondsPerReferenceAnalysis;
  }
  if (input.referenceBrandPending) {
    analysisSeconds += rates.secondsPerReferenceBrandAnalysis;
  }

  const generationSeconds = totalOutputs * secondsPerImage(resolvedModel, rates);
  const scoringSeconds = totalOutputs * rates.secondsPerScoring;
  const estimatedRuntimeSeconds =
    analysisSeconds + generationSeconds + scoringSeconds;

  const labels = buildOutputLabels({
    campaignType: input.campaignType,
    productCount,
    totalOutputs,
    outputsPerProduct: input.settings.outputsPerProduct,
  });

  return {
    productCount,
    referenceCount,
    totalOutputs,
    outputsLabel: labels.outputsLabel,
    resultLabel: labels.resultLabel,
    provider: input.settings.provider,
    providerLabel: campaignProviderLabel(input.settings.provider),
    resolvedModel,
    estimatedCost,
    estimatedRuntimeSeconds,
    breakdown,
  };
}

export { formatCost };
