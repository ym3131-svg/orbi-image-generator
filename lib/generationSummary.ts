import {
  campaignTypeLabel,
  referenceStrengthLabel,
  sceneBehaviorLabel,
  type CampaignGenerationSettings,
  type CampaignType,
} from "@/lib/campaignGeneration";
import {
  formatReferenceDnaSummary,
  hasReferenceDna,
  type ReferenceDna,
} from "@/lib/referenceDna";

export type GenerationResultsSummary = {
  generationType: string;
  referenceStrength?: string;
  sceneBehavior?: string;
  outputCount: number;
  productName: string;
  referenceCount?: number;
  referenceBrandName?: string | null;
  styleMergeInfluence?: number | null;
  referenceDnaSummary: string[];
  isCampaign: boolean;
};

export function buildCampaignResultsSummary(input: {
  campaignType: CampaignType;
  settings: CampaignGenerationSettings;
  outputCount: number;
  productName: string;
  referenceCount: number;
  referenceDna: ReferenceDna | null;
  referenceBrandName?: string | null;
}): GenerationResultsSummary {
  const referenceDnaSummary = hasReferenceDna(input.referenceDna)
    ? formatReferenceDnaSummary(input.referenceDna!)
    : [];
  const referenceBrandName = input.referenceBrandName?.trim() || null;

  return {
    generationType: campaignTypeLabel(input.campaignType),
    referenceStrength: referenceStrengthLabel(input.settings.referenceStrength),
    sceneBehavior: sceneBehaviorLabel(input.settings.sceneBehavior),
    outputCount: input.outputCount,
    productName: input.productName,
    referenceCount: input.referenceCount,
    referenceBrandName,
    styleMergeInfluence: referenceBrandName
      ? input.settings.styleMergeInfluence
      : null,
    referenceDnaSummary,
    isCampaign: true,
  };
}

export function buildLegacyResultsSummary(input: {
  generationType: string;
  outputCount: number;
  productName: string;
}): GenerationResultsSummary {
  return {
    generationType: input.generationType,
    outputCount: input.outputCount,
    productName: input.productName,
    referenceDnaSummary: [],
    isCampaign: false,
  };
}
