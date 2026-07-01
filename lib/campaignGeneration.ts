import type { AspectRatio, OutputQuality } from "@/lib/promptGenerator";
import type { ModelChoice } from "@/lib/providers/types";
import type { ProductGroup } from "@/lib/productGroups";
import { detectCampaignTypeFromGroups } from "@/lib/productGroups";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { ReferenceDna } from "@/lib/referenceDna";

export type CampaignProviderPreference = "auto" | ModelChoice;

export type CampaignType = "product-campaign" | "collection-campaign";
export type ReferenceStrengthLevel =
  | "low"
  | "medium"
  | "high"
  | "very-high";
export type SceneBehavior = "inspired" | "recreate" | "variations";

export const SCENE_BEHAVIOR_OPTIONS: {
  id: SceneBehavior;
  title: string;
  description: string;
}[] = [
  {
    id: "inspired",
    title: "Inspired",
    description: "Create new scenes using the reference style.",
  },
  {
    id: "recreate",
    title: "Recreate",
    description: "Replace the products inside the reference scene.",
  },
  {
    id: "variations",
    title: "Variations",
    description: "Generate multiple scenes within the same style.",
  },
];

export const CAMPAIGN_PROVIDER_OPTIONS: CampaignProviderPreference[] = [
  "auto",
  "openai",
  "gemini",
  "both",
];

export const OUTPUTS_PER_PRODUCT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
export type OutputsPerProduct = (typeof OUTPUTS_PER_PRODUCT_OPTIONS)[number];

export const STYLE_MERGE_INFLUENCE_OPTIONS = [25, 50, 75, 100] as const;
export type StyleMergeInfluence = (typeof STYLE_MERGE_INFLUENCE_OPTIONS)[number];

export type ProductDetectionMode = "automatic" | "one-product" | "multiple-products";
export type CampaignTypeOverride = "automatic" | CampaignType;

export const PRODUCT_DETECTION_OPTIONS: ProductDetectionMode[] = [
  "automatic",
  "one-product",
  "multiple-products",
];

export function productDetectionLabel(mode: ProductDetectionMode): string {
  switch (mode) {
    case "automatic":
      return "Automatic";
    case "one-product":
      return "One product";
    case "multiple-products":
      return "Multiple products";
    default:
      return mode;
  }
}

export type CampaignGenerationSettings = {
  outputsPerProduct: OutputsPerProduct;
  referenceStrength: ReferenceStrengthLevel;
  sceneBehavior: SceneBehavior;
  styleMergeInfluence: StyleMergeInfluence;
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
  provider: CampaignProviderPreference;
  productDetection: ProductDetectionMode;
  campaignTypeOverride: CampaignTypeOverride;
  notes: string;
};

export const DEFAULT_CAMPAIGN_SETTINGS: CampaignGenerationSettings = {
  outputsPerProduct: 3,
  referenceStrength: "high",
  sceneBehavior: "recreate",
  styleMergeInfluence: 50,
  aspectRatio: "1:1",
  outputQuality: "2k",
  provider: "auto",
  productDetection: "automatic",
  campaignTypeOverride: "automatic",
  notes: "",
};

export const MAX_CAMPAIGN_PRODUCT_IMAGES = 20;

export const CAMPAIGN_CORE_PROMPT = `The supplied product images determine WHAT to photograph:
shape, materials, texture, colors, details, and dimensions.

The creative reference images determine HOW to photograph:
composition, camera distance, framing, crop, environment, lighting, shadows, props, styling, and depth of field.

Recreate the photographic language of the creative references.
Replace the reference products with the supplied products.

Preserve from the references:
- framing
- camera distance
- composition
- product size in frame
- scene styling
- lighting and shadows

Do not create a catalog shot.
Do not center the product unless the references do.
Do not enlarge the product beyond the reference composition.
Do not copy products from the references.`;

export function referenceStrengthLabel(level: ReferenceStrengthLevel): string {
  if (level === "very-high") return "Very High";
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export function sceneBehaviorLabel(behavior: SceneBehavior): string {
  switch (behavior) {
    case "inspired":
      return "Inspired by references";
    case "recreate":
      return "Recreate references";
    case "variations":
      return "Generate variations";
    default:
      return behavior;
  }
}

export function campaignProviderLabel(
  preference: CampaignProviderPreference,
): string {
  if (preference === "auto") return "Auto";
  if (preference === "openai") return "OpenAI";
  if (preference === "gemini") return "Gemini";
  return "Both";
}

export function resolveCampaignProviderModel(
  preference: CampaignProviderPreference,
  input: { openAiConnected: boolean; geminiConnected: boolean },
): ModelChoice {
  if (preference !== "auto") return preference;
  if (input.openAiConnected && input.geminiConnected) return "both";
  if (input.openAiConnected) return "openai";
  if (input.geminiConnected) return "gemini";
  return "both";
}

export type CampaignSummaryDisplay = {
  campaignType: CampaignType;
  productCount: number;
  referenceCount: number;
  referenceBrandName: string | null;
  styleMergeInfluence: StyleMergeInfluence | null;
  outputsLabel: string | null;
  resultLabel: string;
  totalOutputsLabel: string | null;
};

export function getAutoDetectedCampaignType(groupCount: number): CampaignType {
  return groupCount >= 2 ? "collection-campaign" : "product-campaign";
}

export function resolveEffectiveCampaignType(
  groups: ProductGroup[],
  settings: Pick<
    CampaignGenerationSettings,
    "productDetection" | "campaignTypeOverride"
  >,
): CampaignType {
  if (settings.campaignTypeOverride !== "automatic") {
    return settings.campaignTypeOverride;
  }

  if (settings.productDetection === "one-product") {
    return "product-campaign";
  }

  if (
    settings.productDetection === "multiple-products" &&
    groups.length >= 2
  ) {
    return "collection-campaign";
  }

  return getAutoDetectedCampaignType(groups.length);
}

export function buildCampaignSummaryDisplay(input: {
  campaignType: CampaignType;
  productCount: number;
  referenceCount: number;
  referenceBrandName?: string | null;
  styleMergeInfluence?: StyleMergeInfluence | null;
  outputsPerProduct: number;
  totalOutputs: number;
}): CampaignSummaryDisplay {
  const referenceBrandName = input.referenceBrandName?.trim() || null;
  const styleMergeInfluence = referenceBrandName
    ? (input.styleMergeInfluence ?? null)
    : null;

  if (input.campaignType === "collection-campaign") {
    return {
      campaignType: input.campaignType,
      productCount: input.productCount,
      referenceCount: input.referenceCount,
      referenceBrandName,
      styleMergeInfluence,
      outputsLabel: null,
      resultLabel: "1 image per product",
      totalOutputsLabel: `${input.totalOutputs} image${input.totalOutputs !== 1 ? "s" : ""}`,
    };
  }

  return {
    campaignType: input.campaignType,
    productCount: input.productCount,
    referenceCount: input.referenceCount,
    referenceBrandName,
    styleMergeInfluence,
    outputsLabel: String(input.outputsPerProduct),
    resultLabel:
      input.productCount > 1
        ? `${input.outputsPerProduct} per product`
        : `${input.totalOutputs} campaign image${input.totalOutputs !== 1 ? "s" : ""}`,
    totalOutputsLabel:
      input.productCount > 1
        ? `${input.totalOutputs} image${input.totalOutputs !== 1 ? "s" : ""}`
        : null,
  };
}

export function resolveCampaignType(groups: ProductGroup[]): CampaignType {
  return detectCampaignTypeFromGroups(groups);
}

export function totalCampaignOutputs(
  _campaignType: CampaignType,
  settings: CampaignGenerationSettings,
  groupCount: number,
): number {
  return Math.max(1, groupCount) * settings.outputsPerProduct;
}

export function campaignTypeLabel(type: CampaignType): string {
  return type === "collection-campaign"
    ? "Collection Campaign"
    : "Product Campaign";
}

export type CampaignGenerationPlan = {
  campaignType: CampaignType;
  productGroups: ProductGroup[];
  creativeReferences: CreativeReferenceImage[];
  referenceDna: ReferenceDna | null;
  settings: CampaignGenerationSettings;
  totalOutputs: number;
};

export function buildCampaignGenerationPlan(input: {
  productGroups: ProductGroup[];
  creativeReferences: CreativeReferenceImage[];
  referenceDna?: ReferenceDna | null;
  settings: CampaignGenerationSettings;
}): CampaignGenerationPlan {
  const campaignType = resolveEffectiveCampaignType(
    input.productGroups,
    input.settings,
  );
  return {
    campaignType,
    productGroups: input.productGroups,
    creativeReferences: input.creativeReferences,
    referenceDna: input.referenceDna ?? null,
    settings: input.settings,
    totalOutputs: totalCampaignOutputs(
      campaignType,
      input.settings,
      input.productGroups.length,
    ),
  };
}
