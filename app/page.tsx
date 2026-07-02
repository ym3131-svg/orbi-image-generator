"use client";

import {
  computeJobAverageScores,
  createPendingGenerationJob,
  formatJobTimestamp,
  isJobGenerating,
  recoverStrandedGenerationJobs,
  resolveJobAverageScores,
  saveGenerationHistory,
  toggleJobImageFavorite,
  type GenerationJob,
  type JobImage,
} from "@/lib/generationJobs";
import {
  buildJobImagesFromIndex,
  createFailedJobImage,
  downloadJobImage,
  jobImageFromResult,
} from "@/lib/placeholderImages";
import { ensureError } from "@/lib/ensureError";
import {
  isDisplayableImageSrc,
  summarizeImageSrc,
} from "@/lib/imageUrl";
import { measureDisplayImageSize } from "@/lib/imageDisplayDimensions";
import { OPENAI_IMAGE_LIMIT } from "@/lib/openaiImageLimit";
import {
  buildWeightedStyleSummary,
  createAnalyzedVisualAnalysis,
  createManualVisualAnalysis,
  EMPTY_VISUAL_DNA_STYLE,
  formatAnalysisDate,
  formatDetectedMaterials,
  hasVisualDnaStyleAttributes,
  isVisualDnaValid,
  totalVisualDnaWeight,
  visualDnaAnalysisSummary,
  VISUAL_DNA_STYLE_FIELDS,
  type VisualDnaReference,
  type WeightedStyleSummary,
} from "@/lib/visualDna";
import { analyzeVisualDnaFromWebsite } from "@/lib/visualDnaAnalysis";
import { importReferenceBrand } from "@/lib/referenceBrandImport";
import { mergeBrandImportCreativeReferences } from "@/lib/creativeReferences";
import type { MaterialCategory } from "@/lib/materialLighting";
import { buildReferenceMaterialProfileSummary } from "@/lib/materialLighting";
import {
  EMPTY_REFERENCE_MATERIAL_PROFILE,
  type ReferenceMaterialProfile,
} from "@/lib/referenceMaterialProfile";
import {
  EMPTY_PHOTOGRAPHY_PROFILE,
  formatPhotographyProfileSummary,
  type PhotographyProfile,
} from "@/lib/photographyProfile";
import { ProductAssetManager } from "@/components/ProductAssetManager";
import {
  analyzeProductFromUrl,
  createAnalyzedProductAnalysis,
  createManualProductAnalysis,
  formatProductAnalysisDate,
  hasProductAttributes,
  mergeAnalyzedProductFields,
  PRODUCT_ADVANCED_FIELDS,
  productAnalysisSummary,
  reanalyzeProductVision,
  resolveAnalysisTargetProduct,
  type ProductAnalysis,
} from "@/lib/productAnalysis";
import {
  EMPTY_PRODUCT_VISUAL_DNA,
  hasProductVisualDna,
  normalizeProductVisualDna,
  PRODUCT_VISUAL_DNA_FIELDS,
  type ProductVisualDna,
} from "@/lib/productVisualDna";
import { EMPTY_PRODUCT_SURFACE_DNA } from "@/lib/productSurfaceDna";
import {
  EMPTY_EXACT_PRODUCT_ASSET,
  getPrimaryProductImage,
  hasExactProductAsset,
  logExactProductDebug,
  prepareExactProductAsset,
  validateExactProductRequirements,
  type ExactProductAsset,
} from "@/lib/exactProduct";
import {
  isPhotographyMode,
  isPreservationMode,
  PRODUCT_FIDELITY_FIELD_HINT,
  PRODUCT_FIDELITY_OPTIONS,
} from "@/lib/productFidelity";
import {
  DEFAULT_PRODUCT_FIDELITY,
  EMPTY_PRODUCT_MEMORY,
  formatLastAnalyzed,
  getSourceOfTruthImages,
  hasProductMemory,
  PRODUCT_IMAGES_MISSING_WARNING,
  productImageDisplaySrc,
  productMemoryStatus,
  productNeedsImageAnalysis,
  type ProductFidelity,
  type ProductImage,
  type ProductMemory,
} from "@/lib/productMemory";
import {
  mergeUploadedProductImages,
  uploadProductImageFiles,
} from "@/lib/productImageUpload";
import {
  averageBrandMatchScore,
  averageFinalScore,
  computeFinalScore,
  matchQualityEmoji,
  matchQualityLabel,
  matchQualityTier,
  prepareBrandMatchContext,
  scoreBrandMatch,
  type BrandMatchScore,
} from "@/lib/brandMatchScore";
import {
  buildBrandFidelityMeta,
  buildCombinedFidelityRetryPrompt,
  partitionBrandAttempts,
  selectBestBrandAttempt,
  shouldRetryBrandMatch,
  type BrandAttemptCandidate,
} from "@/lib/brandFidelityRetry";
import {
  buildProductFidelityMeta,
  MAX_FIDELITY_RETRIES,
  partitionFidelityAttempts,
  selectBestFidelityAttempt,
  shouldRetryProductMatch,
  type FidelityAttemptCandidate,
} from "@/lib/productFidelityRetry";
import {
  photographyReferenceWarning,
  validatePhotographyRequirements,
} from "@/lib/productPhotography";
import {
  buildScoredAttempt,
  isCampaignCreativeType,
  partitionScoredAttempts,
  selectBestScoredAttempt,
  type ScoredGenerationAttempt,
} from "@/lib/generationScoring";
import {
  averageProductMatchScore,
  formatProductMatchBadge,
  productMatchTier,
  productMatchTierLabel,
  productMatchTierEmoji,
  scoreProductMatch,
  type ProductMatchScore,
} from "@/lib/productMatchScore";
import {
  buildProductPreservationStatus,
  EXACT_PRODUCT_MODE_DESCRIPTION,
  EXACT_PRODUCT_SAFETY_CHECK_HINT,
  hasLockedProductAttributes,
  isProductPreservationSafe,
  lockedAttributesSummary,
  PRODUCT_PRESERVATION_WORKFLOW,
  toProductPreservationRecord,
  type ProductPreservationRecord,
} from "@/lib/productPreservation";
import { generatePrompts, normalizeOutputCount, type GenerationMode, type OutputCount, type ProductRules, type WorkspaceRules } from "@/lib/promptGenerator";
import {
  assignPromptsToProviders,
  getProviderSplit,
  type ModelChoice,
} from "@/lib/providers";
import {
  getMissingProviders,
  isGeminiConnected,
  isOpenAiConnected,
  isProviderConnected,
  EMPTY_PROVIDER_SETTINGS,
  loadProviderSettings,
  saveProviderSettings,
  type ProviderName,
  type ProviderSettings,
} from "@/lib/providerSettings";
import {
  getStoredProductImageCount,
  loadWorkspaces,
  persistWorkspaces,
  type AnalysisPersistMeta,
} from "@/lib/workspaces";
import { Combobox } from "@/components/Combobox";
import { EstimatedCostPanel } from "@/components/EstimatedCostPanel";
import { ProductDiagnosticsPanel } from "@/components/ProductDiagnosticsPanel";
import {
  ProviderHealthPanel,
  ProviderQuotaNotice,
  ProviderReadinessNotice,
} from "@/components/ProviderHealthPanel";
import { GeminiCapabilityPanel } from "@/components/GeminiCapabilityPanel";
import { GeminiModelDebugPanel } from "@/components/GeminiModelDebugPanel";
import { GeminiQuickTestPanel } from "@/components/GeminiQuickTestPanel";
import { CampaignProductsSection } from "@/components/CampaignProductsSection";
import { CampaignCreativeReferencesSection } from "@/components/CampaignCreativeReferencesSection";
import {
  CampaignGenerateSection,
  DEFAULT_CAMPAIGN_SETTINGS,
} from "@/components/CampaignGenerateSection";
import { CampaignDeveloperPanel, buildProductScaleMatchResult, type ProductScaleMatchResult } from "@/components/CampaignDeveloperPanel";
import { SegmentedControl } from "@/components/SegmentedControl";
import { GenerationSummaryPanel } from "@/components/GenerationSummaryPanel";
import {
  buildCampaignResultsSummary,
  buildLegacyResultsSummary,
} from "@/lib/generationSummary";
import { ActiveWorkspaceBar } from "@/components/ActiveWorkspaceBar";
import {
  type CampaignGenerationSettings,
  type CampaignTypeOverride,
  type ProductDetectionMode,
  campaignTypeLabel,
  referenceStrengthLabel,
  resolveCampaignProviderModel,
  resolveEffectiveCampaignType,
  sceneBehaviorLabel,
} from "@/lib/campaignGeneration";
import { analyzeUploadedProductGroups } from "@/lib/campaignImageUpload";
import {
  completeCampaignPipeline,
  createCampaignPipelineSteps,
  setCampaignPipelineStep,
  type CampaignPipelineSteps,
} from "@/lib/campaignPipeline";
import { GenerationPipelinePanel } from "@/components/GenerationPipelinePanel";
import type { ProductGroup } from "@/lib/productGroups";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { generateCampaignPrompts } from "@/lib/campaignPromptGenerator";
import { resolveCampaignPromptStrategy } from "@/lib/campaignPromptStrategy";
import { buildCampaignStyleMergePrompt } from "@/lib/campaignStyleMerge";
import {
  brandNameFromUrl,
  clearedCampaignReferenceBrandState,
  logReferenceBrandRemoved,
  type CampaignReferenceBrand,
} from "@/lib/referenceBrand";
import { EMPTY_REFERENCE_DNA, normalizeReferenceDna, type ReferenceDna } from "@/lib/referenceDna";
import {
  hasReferenceLightingDna,
  type ReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import {
  hasReferenceReflectionDna,
  type ReferenceReflectionDna,
} from "@/lib/referenceReflectionDna";
import {
  hasReferenceCameraDna,
  type ReferenceCameraDna,
} from "@/lib/referenceCameraDna";
import {
  scoreLightingRealism,
  shouldRetryLightingRealism,
  type LightingRealismScore,
} from "@/lib/lightingRealismScore";
import {
  scoreReflectionRealism,
  shouldRetryReflectionRealism,
  type ReflectionRealismScore,
} from "@/lib/reflectionRealismScore";
import {
  buildCombinedCampaignRealismRetryPrompt,
  buildEnvironmentalIntegrationRetryPrompt,
  looksPhotographic,
  scoreEnvironmentalIntegration,
  shouldRetryEnvironmentalIntegration,
  type EnvironmentalIntegrationScore,
} from "@/lib/environmentalIntegrationScore";
import {
  buildAestheticQualityRetryPrompt,
  scoreAestheticQuality,
  shouldRetryAestheticQuality,
  type AestheticQualityScore,
} from "@/lib/aestheticQualityScore";
import type { CampaignPromptStrategy } from "@/lib/campaignPromptStrategy";
import type { SceneBehavior } from "@/lib/campaignGeneration";
import type { ProductSurfaceDna } from "@/lib/productSurfaceDna";
import { validateGenerationReadiness } from "@/lib/providerHealth";
import {
  parseProviderError,
  resolveCaughtProviderError,
  throwIfProviderGenerationResponseNotOk,
  toJobImageProviderError,
  type GenerationErrorResponse,
  type ParsedProviderError,
} from "@/lib/providerErrors";
import {
  loadDeveloperModeEnabled,
  setDeveloperModeEnabled,
} from "@/lib/developerMode";
import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import {
  ProviderSettingsForm,
  createEmptyProviderSettingsDraft,
} from "@/components/ProviderSettingsForm";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* ─── Types ─────────────────────────────────────────────────────────────── */

type Product = {
  id: string;
  name: string;
  productUrl: string;
  analysis: ProductAnalysis;
  productImages: ProductImage[];
  productVisualDna: ProductVisualDna;
  productMemory: ProductMemory;
  exactProductAsset: ExactProductAsset;
  lastAnalyzed: string;
  analysisDiagnostics?: ProductAnalysisDiagnostics;
} & ProductRules;

type Workspace = {
  id: string;
  name: string;
  websiteUrl: string;
  products: Product[];
  presets: GenerationPreset[];
  visualDnaReferences: VisualDnaReference[];
} & WorkspaceRules;

type VisualDnaDraft = Omit<VisualDnaReference, "id">;

type GenerationPreset = {
  id: string;
  name: string;
  creativeType: CreativeType;
  visualDirection: VisualDirection;
  notes: string;
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
};

type PresetDraft = Omit<GenerationPreset, "id">;

const EMPTY_WORKSPACE_RULES: WorkspaceRules = {
  brandDescription: "",
  aestheticKeywords: "",
  avoidKeywords: "",
  materials: "",
};

const EMPTY_PRODUCT_RULES: ProductRules = {
  productDescription: "",
  materials: "",
  visualDetails: "",
  themes: "",
  avoidKeywords: "",
};

type CreativeType =
  | "product-photography"
  | "lifestyle"
  | "social-media"
  | "brand-campaign"
  | "editorial";

type VisualDirection =
  | "clean-minimal"
  | "warm-organic"
  | "bold-modern"
  | "luxury-refined";

type OutputQuality = "2k" | "4k";
type AspectRatio = "1:1" | "4:5" | "16:9" | "9:16";

type FormState = {
  workspaceId: string;
  productId: string;
  creativeType: CreativeType;
  visualDirection: VisualDirection;
  outputQuality: OutputQuality;
  aspectRatio: AspectRatio;
  outputCount: OutputCount;
  generationMode: GenerationMode;
  productFidelity: ProductFidelity;
  model: ModelChoice;
  notes: string;
};

type ModalMode =
  | { type: "closed" }
  | { type: "workspace"; editingId?: string }
  | { type: "product"; editingId?: string }
  | { type: "product-assets"; productId: string }
  | { type: "preset"; editingId?: string }
  | { type: "visual-dna"; editingId?: string }
  | { type: "settings" };

/* ─── Constants ─────────────────────────────────────────────────────────── */

const CREATIVE_TYPES: { value: CreativeType; label: string }[] = [
  { value: "product-photography", label: "Product Photography" },
  { value: "lifestyle", label: "Lifestyle" },
  { value: "social-media", label: "Social Media" },
  { value: "brand-campaign", label: "Brand Campaign" },
  { value: "editorial", label: "Editorial" },
];

const VISUAL_DIRECTIONS: { value: VisualDirection; label: string }[] = [
  { value: "clean-minimal", label: "Clean & Minimal" },
  { value: "warm-organic", label: "Warm & Organic" },
  { value: "bold-modern", label: "Bold & Modern" },
  { value: "luxury-refined", label: "Luxury & Refined" },
];

const ASPECT_RATIOS: AspectRatio[] = ["1:1", "4:5", "16:9", "9:16"];

const OUTPUT_COUNT_OPTIONS: OutputCount[] = [6, 12, 24];

const GENERATION_MODES: {
  value: GenerationMode;
  label: string;
  description: string;
}[] = [
  {
    value: "exploration",
    label: "Exploration",
    description: "Maximize variation across angles, compositions, and scenes.",
  },
  {
    value: "production",
    label: "Production",
    description: "Maintain consistent framing and camera perspective.",
  },
  {
    value: "campaign",
    label: "Campaign",
    description: "Unified art direction across the entire batch.",
  },
];

const SEED_ANALYZED_AT = {
  yoruNagare: 1_735_603_200_000,
  yoruKinrei: 1_735_344_000_000,
  yoruPrimary: 1_735_344_000_000,
  mudiRuarua: 1_735_689_600_000,
  mudiQuiet: 1_735_430_400_000,
  mudiPrimary: 1_735_689_600_000,
} as const;

function seedProductMemory(
  visualDna: ProductVisualDna | Omit<ProductVisualDna, "surfaceDna">,
  confidence: number,
  analyzedAt: number,
): ProductMemory {
  const normalized = normalizeProductVisualDna(visualDna);
  return {
    confidence,
    preserveFeatures: [
      normalized.silhouette,
      normalized.proportions,
      normalized.construction,
      normalized.materials,
      normalized.colors,
      normalized.distinguishingFeatures,
    ].filter(Boolean),
    analyzedAt,
  };
}

function seedMaterialProfile(
  detectedMaterials: MaterialCategory[],
  objectTypes: string[],
  confidence: number,
  analyzedAt: number | null,
): ReferenceMaterialProfile {
  return {
    detectedMaterials,
    objectTypes,
    materialLightingRules: {},
    confidence,
    analyzedAt,
  };
}

function seedPhotographyProfile(
  objectTypes: string[],
  photographyTechniques: string[],
  fields: {
    compositionStyle?: string;
    cameraDistance?: string;
    focalLengthStyle?: string;
    depthOfFieldStyle?: string;
    shadowStyle?: string;
  },
  analyzedAt: number | null,
): PhotographyProfile {
  return {
    objectTypes,
    photographyTechniques,
    compositionStyle: fields.compositionStyle ?? "",
    cameraDistance: fields.cameraDistance ?? "",
    focalLengthStyle: fields.focalLengthStyle ?? "",
    depthOfFieldStyle: fields.depthOfFieldStyle ?? "",
    shadowStyle: fields.shadowStyle ?? "",
    analyzedAt,
  };
}

const INITIAL_WORKSPACES: Workspace[] = [
  {
    id: "ws-yoru",
    name: "YORU",
    websiteUrl: "https://yoru.studio",
    brandDescription:
      "Contemporary jewelry with Japanese-inspired aesthetics and quiet elegance.",
    aestheticKeywords:
      "minimal, serene, flowing lines, wabi-sabi, silver tones, negative space",
    avoidKeywords:
      "cluttered, flashy, neon, busy backgrounds, loud colors, heavy ornamentation",
    materials: "sterling silver, oxidized silver, silk cord",
    products: [
      {
        id: "prod-nagare",
        name: "Nagare Pendant",
        productUrl: "https://yoru.studio/products/nagare-pendant",
        analysis: createManualProductAnalysis(),
        productDescription:
          "Fluid silver pendant inspired by flowing water, suspended on a minimal silk cord.",
        materials: "oxidized sterling silver, black silk cord",
        visualDetails:
          "organic curved silhouette, matte oxidized finish, single focal drop shape",
        themes: "movement, water, stillness, Japanese craft",
        avoidKeywords: "sharp geometric angles, gold plating, gemstone accents",
        productVisualDna: {
          category: "Sculptural pendant jewelry",
          silhouette: "Fluid organic drop with a single curved focal point",
          proportions: "Compact pendant scale with a longer vertical drop than width",
          construction: "Single sculpted metal form suspended from a cord",
          materials: "Oxidized sterling silver with matte finish, black silk cord",
          finishes: "Matte oxidized surface with soft gunmetal patina",
          colors: "Charcoal silver, deep black cord, muted gunmetal tones",
          distinguishingFeatures:
            "Water-inspired curve, oxidized matte surface, minimal cord attachment",
          surfaceDna: { ...EMPTY_PRODUCT_SURFACE_DNA },
          sourceImageUrls: [],
          analyzedAt: SEED_ANALYZED_AT.yoruNagare,
        },
        productImages: [],
        productMemory: seedProductMemory(
          {
            category: "Sculptural pendant jewelry",
            silhouette: "Fluid organic drop with a single curved focal point",
            proportions: "Compact pendant scale with a longer vertical drop than width",
            construction: "Single sculpted metal form suspended from a cord",
            materials: "Oxidized sterling silver with matte finish, black silk cord",
            finishes: "Matte oxidized surface with soft gunmetal patina",
            colors: "Charcoal silver, deep black cord, muted gunmetal tones",
            distinguishingFeatures:
              "Water-inspired curve, oxidized matte surface, minimal cord attachment",
            sourceImageUrls: [],
            analyzedAt: SEED_ANALYZED_AT.yoruNagare,
          },
          93,
          SEED_ANALYZED_AT.yoruNagare,
        ),
        lastAnalyzed: new Date(SEED_ANALYZED_AT.yoruNagare).toISOString(),
        exactProductAsset: { ...EMPTY_EXACT_PRODUCT_ASSET },
      },
      {
        id: "prod-kinrei",
        name: "Kinrei Pendant",
        productUrl: "https://yoru.studio/products/kinrei-pendant",
        analysis: createManualProductAnalysis(),
        productDescription:
          "Delicate silver pendant with a quiet lantern-like form for everyday wear.",
        materials: "polished sterling silver, adjustable silk cord",
        visualDetails:
          "soft rounded edges, mirror polish highlight, compact scale",
        themes: "light, evening ritual, intimacy",
        avoidKeywords: "heavy chains, industrial textures, oversized scale",
        productVisualDna: {
          category: "Pendant jewelry",
          silhouette: "Soft lantern-like rounded pendant",
          proportions: "Small compact form with gentle vertical emphasis",
          construction: "Polished single-piece metal pendant on adjustable cord",
          materials: "Mirror-polished sterling silver, silk cord",
          finishes: "Mirror polish with crisp highlight reflections",
          colors: "Bright silver highlights, soft neutral reflections",
          distinguishingFeatures:
            "Rounded edges, mirror polish, intimate compact scale",
          surfaceDna: { ...EMPTY_PRODUCT_SURFACE_DNA },
          sourceImageUrls: [],
          analyzedAt: SEED_ANALYZED_AT.yoruKinrei,
        },
        productImages: [],
        productMemory: seedProductMemory(
          {
            category: "Pendant jewelry",
            silhouette: "Soft lantern-like rounded pendant",
            proportions: "Small compact form with gentle vertical emphasis",
            construction: "Polished single-piece metal pendant on adjustable cord",
            materials: "Mirror-polished sterling silver, silk cord",
            finishes: "Mirror polish with crisp highlight reflections",
            colors: "Bright silver highlights, soft neutral reflections",
            distinguishingFeatures:
              "Rounded edges, mirror polish, intimate compact scale",
            sourceImageUrls: [],
            analyzedAt: SEED_ANALYZED_AT.yoruKinrei,
          },
          89,
          SEED_ANALYZED_AT.yoruKinrei,
        ),
        lastAnalyzed: new Date(SEED_ANALYZED_AT.yoruKinrei).toISOString(),
        exactProductAsset: { ...EMPTY_EXACT_PRODUCT_ASSET },
      },
    ],
    presets: [
      {
        id: "preset-yoru-social",
        name: "Social Grid",
        creativeType: "social-media",
        visualDirection: "clean-minimal",
        notes: "Clean backgrounds, product centered, optimized for Instagram feed.",
        aspectRatio: "1:1",
        outputQuality: "2k",
      },
      {
        id: "preset-yoru-campaign",
        name: "Campaign Hero",
        creativeType: "brand-campaign",
        visualDirection: "luxury-refined",
        notes: "Cinematic wide compositions with dramatic negative space.",
        aspectRatio: "16:9",
        outputQuality: "4k",
      },
    ],
    visualDnaReferences: [
      {
        id: "vdna-yoru-primary",
        url: "https://yoru.studio",
        brandName: "YORU",
        weight: 70,
        lightingStyle: "Soft diffused natural light with gentle shadow falloff",
        compositionStyle: "Minimal centered product with generous negative space",
        backgroundStyle: "Seamless warm grey and soft white tones",
        colorTreatment: "Muted silver, charcoal, and warm neutral palette",
        materialTreatment: "Matte oxidized metal with subtle silk texture",
        mood: "Serene, contemplative, quietly luxurious",
        referenceMaterialProfile: seedMaterialProfile(
          ["metal", "textile"],
          ["jewelry", "accessories", "table objects"],
          94,
          SEED_ANALYZED_AT.yoruPrimary,
        ),
        photographyProfile: seedPhotographyProfile(
          ["jewelry", "pendants", "accessories"],
          ["edge highlights", "shallow depth of field", "controlled reflections"],
          {
            compositionStyle: "Minimal centered product with generous negative space",
            cameraDistance: "Medium close product distance",
            focalLengthStyle: "Standard product lens with slight compression",
            depthOfFieldStyle: "Shallow depth of field with soft background falloff",
            shadowStyle: "Gentle directional shadows with soft edges",
          },
          SEED_ANALYZED_AT.yoruPrimary,
        ),
        analysis: createAnalyzedVisualAnalysis(94, SEED_ANALYZED_AT.yoruPrimary),
      },
      {
        id: "vdna-yoru-cos",
        url: "https://www.cos.com",
        brandName: "COS",
        weight: 30,
        lightingStyle: "Even high-key studio lighting with crisp clarity",
        compositionStyle: "Architectural framing with strong geometric balance",
        backgroundStyle: "Clean white and pale concrete surfaces",
        colorTreatment: "Desaturated cool neutrals with high clarity",
        materialTreatment: "Smooth matte surfaces with precise edges",
        mood: "Modern, restrained, editorial calm",
        referenceMaterialProfile: seedMaterialProfile(
          ["textile", "metal"],
          ["apparel", "accessories", "footwear"],
          0,
          null,
        ),
        photographyProfile: { ...EMPTY_PHOTOGRAPHY_PROFILE },
        analysis: createManualVisualAnalysis(),
      },
    ],
  },
  {
    id: "ws-mudi",
    name: "MUDI",
    websiteUrl: "https://mudi.co",
    brandDescription:
      "Mindful accessories for everyday ritual and intentional living.",
    aestheticKeywords:
      "earthy, calm, tactile, ritual, natural, soft light, grounded",
    avoidKeywords:
      "synthetic, glossy plastic, aggressive marketing, harsh shadows, neon",
    materials: "natural stone, cotton thread, wood beads, brass",
    products: [
      {
        id: "prod-ruarua",
        name: "RuaRua Bracelet",
        productUrl: "",
        analysis: createManualProductAnalysis(),
        productDescription:
          "Hand-knotted bracelet of natural stone and cotton thread for daily ritual.",
        materials: "matte river stone, unbleached cotton, brass spacer beads",
        visualDetails:
          "irregular stone shapes, visible knotwork, earthy matte surfaces",
        themes: "grounding, repetition, touch, morning ritual",
        avoidKeywords: "metallic shine, symmetrical perfection, synthetic dyes",
        productVisualDna: {
          category: "Bracelet jewelry",
          silhouette: "Continuous circular bracelet with irregular stone beads",
          proportions: "Wrist-scale loop with varied bead sizes",
          construction: "Hand-knotted cotton thread with stone and brass spacers",
          materials: "Matte river stone, unbleached cotton, brass beads",
          finishes: "Matte stone surfaces with natural texture",
          colors: "Warm stone grey, natural cotton, muted brass",
          distinguishingFeatures:
            "Irregular stone shapes, visible knotwork, earthy matte finish",
          surfaceDna: { ...EMPTY_PRODUCT_SURFACE_DNA },
          sourceImageUrls: [],
          analyzedAt: SEED_ANALYZED_AT.mudiRuarua,
        },
        productImages: [],
        productMemory: seedProductMemory(
          {
            category: "Bracelet jewelry",
            silhouette: "Continuous circular bracelet with irregular stone beads",
            proportions: "Wrist-scale loop with varied bead sizes",
            construction: "Hand-knotted cotton thread with stone and brass spacers",
            materials: "Matte river stone, unbleached cotton, brass beads",
            finishes: "Matte stone surfaces with natural texture",
            colors: "Warm stone grey, natural cotton, muted brass",
            distinguishingFeatures:
              "Irregular stone shapes, visible knotwork, earthy matte finish",
            sourceImageUrls: [],
            analyzedAt: SEED_ANALYZED_AT.mudiRuarua,
          },
          91,
          SEED_ANALYZED_AT.mudiRuarua,
        ),
        lastAnalyzed: new Date(SEED_ANALYZED_AT.mudiRuarua).toISOString(),
        exactProductAsset: { ...EMPTY_EXACT_PRODUCT_ASSET },
      },
      {
        id: "prod-quiet",
        name: "Quiet Path 108",
        productUrl: "",
        analysis: createManualProductAnalysis(),
        productDescription:
          "108-bead mala for meditation with natural wood and stone elements.",
        materials: "sandalwood beads, grey stone guru bead, cotton tassel",
        visualDetails:
          "uniform bead spacing, soft wood grain, muted natural palette",
        themes: "meditation, pilgrimage, patience, cyclical form",
        avoidKeywords: "plastic beads, bright colors, logo embossing",
        productVisualDna: {
          category: "Mala beads",
          silhouette: "Long circular mala strand with uniform bead loop",
          proportions: "108 small beads with a larger guru bead and tassel",
          construction: "Strung bead sequence with knotted tassel terminus",
          materials: "Sandalwood beads, grey stone guru bead, cotton tassel",
          finishes: "Soft matte wood grain with natural variation",
          colors: "Soft sandalwood tan, grey stone, off-white cotton",
          distinguishingFeatures:
            "Uniform bead spacing, soft wood grain, muted natural palette",
          surfaceDna: { ...EMPTY_PRODUCT_SURFACE_DNA },
          sourceImageUrls: [],
          analyzedAt: SEED_ANALYZED_AT.mudiQuiet,
        },
        productImages: [],
        productMemory: seedProductMemory(
          {
            category: "Mala beads",
            silhouette: "Long circular mala strand with uniform bead loop",
            proportions: "108 small beads with a larger guru bead and tassel",
            construction: "Strung bead sequence with knotted tassel terminus",
            materials: "Sandalwood beads, grey stone guru bead, cotton tassel",
            finishes: "Soft matte wood grain with natural variation",
            colors: "Soft sandalwood tan, grey stone, off-white cotton",
            distinguishingFeatures:
              "Uniform bead spacing, soft wood grain, muted natural palette",
            sourceImageUrls: [],
            analyzedAt: SEED_ANALYZED_AT.mudiQuiet,
          },
          87,
          SEED_ANALYZED_AT.mudiQuiet,
        ),
        lastAnalyzed: new Date(SEED_ANALYZED_AT.mudiQuiet).toISOString(),
        exactProductAsset: { ...EMPTY_EXACT_PRODUCT_ASSET },
      },
    ],
    presets: [
      {
        id: "preset-mudi-lifestyle",
        name: "Morning Ritual",
        creativeType: "lifestyle",
        visualDirection: "warm-organic",
        notes: "Soft natural light, hands-in-frame, calm domestic settings.",
        aspectRatio: "4:5",
        outputQuality: "2k",
      },
      {
        id: "preset-mudi-product",
        name: "Product Detail",
        creativeType: "product-photography",
        visualDirection: "clean-minimal",
        notes: "Macro texture focus on stone and thread craftsmanship.",
        aspectRatio: "1:1",
        outputQuality: "4k",
      },
    ],
    visualDnaReferences: [
      {
        id: "vdna-mudi-primary",
        url: "https://mudi.co",
        brandName: "MUDI",
        weight: 65,
        lightingStyle: "Warm morning window light with soft directional shadows",
        compositionStyle: "Intimate close framing with tactile foreground detail",
        backgroundStyle: "Natural linen, wood, and stone surfaces",
        colorTreatment: "Earthy ochre, sage, sand, and muted stone grey",
        materialTreatment: "Matte natural stone, raw cotton, and aged brass",
        mood: "Grounded, ritualistic, calm and intentional",
        referenceMaterialProfile: seedMaterialProfile(
          ["textile", "metal", "stone"],
          ["bracelets", "mala beads", "ritual objects"],
          91,
          SEED_ANALYZED_AT.mudiPrimary,
        ),
        photographyProfile: seedPhotographyProfile(
          ["bracelets", "beads", "ritual objects"],
          ["grazing light", "macro detail", "tactile close framing"],
          {
            compositionStyle: "Intimate close framing with tactile foreground detail",
            cameraDistance: "Macro to medium close distance",
            focalLengthStyle: "Macro-capable lens with natural perspective",
            depthOfFieldStyle: "Moderate depth of field keeping texture readable",
            shadowStyle: "Soft directional shadows revealing surface grain",
          },
          SEED_ANALYZED_AT.mudiPrimary,
        ),
        analysis: createAnalyzedVisualAnalysis(91, SEED_ANALYZED_AT.mudiPrimary),
      },
      {
        id: "vdna-mudi-aesop",
        url: "https://www.aesop.com",
        brandName: "Aesop",
        weight: 35,
        lightingStyle: "Moody ambient light with deep shadow contrast",
        compositionStyle: "Still-life arrangements with layered depth",
        backgroundStyle: "Dark timber, plaster, and botanical textures",
        colorTreatment: "Rich amber, deep brown, and muted botanical greens",
        materialTreatment: "Glass, ceramic, and apothecary-grade packaging textures",
        mood: "Sensory, refined, quietly evocative",
        referenceMaterialProfile: seedMaterialProfile(
          ["glass", "ceramic"],
          ["skincare bottles", "vessels", "packaging"],
          0,
          null,
        ),
        photographyProfile: seedPhotographyProfile(
          ["ceramic vessels", "glass bottles", "packaging"],
          ["soft wrap lighting", "controlled reflections"],
          {
            compositionStyle: "Still-life arrangements with layered depth",
            cameraDistance: "Medium product distance with environmental context",
            focalLengthStyle: "Standard lens with natural depth layering",
            depthOfFieldStyle: "Selective focus across layered objects",
            shadowStyle: "Deep ambient shadows with rich contrast",
          },
          null,
        ),
        analysis: createManualVisualAnalysis(),
      },
    ],
  },
];

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function creativeTypeLabel(value: CreativeType) {
  return CREATIVE_TYPES.find((t) => t.value === value)?.label ?? value;
}

function visualDirectionLabel(value: VisualDirection) {
  return VISUAL_DIRECTIONS.find((d) => d.value === value)?.label ?? value;
}

function generationModeLabel(value: GenerationMode) {
  return GENERATION_MODES.find((mode) => mode.value === value)?.label ?? value;
}

function presetMatchesForm(preset: GenerationPreset, form: FormState) {
  return (
    preset.creativeType === form.creativeType &&
    preset.visualDirection === form.visualDirection &&
    preset.notes === form.notes &&
    preset.aspectRatio === form.aspectRatio &&
    preset.outputQuality === form.outputQuality
  );
}

/* ─── Primitives ────────────────────────────────────────────────────────── */

function OrbiMark({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex h-8 w-8 items-center justify-center rounded-lg bg-accent shadow-soft ${className}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
      >
        <circle cx="8" cy="8" r="5.5" stroke="white" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="2" fill="white" />
      </svg>
    </div>
  );
}

function SectionTitle({
  step,
  title,
  description,
}: {
  step?: string;
  title: string;
  description?: string;
}) {
  const displayTitle = step ? `${step} — ${title.toUpperCase()}` : title;

  return (
    <div className="mb-4">
      <h2 className="text-[clamp(1.5rem,2.5vw,1.75rem)] font-bold tracking-[-0.02em] text-foreground">
        {displayTitle}
      </h2>
      {description && (
        <p className="mt-2 text-[15px] leading-relaxed text-secondary/80">
          {description}
        </p>
      )}
    </div>
  );
}

function FieldLabel({
  children,
  hint,
  variant = "default",
}: {
  children: React.ReactNode;
  hint?: string;
  variant?: "default" | "hero";
}) {
  if (variant === "hero") {
    return (
      <div className="mb-2">
        <label className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
          {children}
        </label>
        {hint && (
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted/80">
            {hint}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mb-3">
      <label className="text-[13px] font-medium tracking-[-0.01em] text-secondary">
        {children}
      </label>
      {hint && (
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{hint}</p>
      )}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] tracking-[-0.01em] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full resize-none rounded-xl border border-border bg-input px-4 py-3 text-[15px] leading-relaxed tracking-[-0.01em] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
    />
  );
}

function GhostButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-elevated ${
          wide ? "max-w-xl" : "max-w-md"
        }`}
      >
        <div className="mb-6">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-[14px] text-secondary">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function FormSection({
  step,
  title,
  description,
  children,
}: {
  step?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-divider px-8 py-12 last:border-b-0">
      <SectionTitle step={step} title={title} description={description} />
      <div className="space-y-7">{children}</div>
    </section>
  );
}

function StepRequiredNotice({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-5 py-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300/75">
        Step required
      </p>
      <p className="mt-2 text-[15px] leading-relaxed text-amber-100/90">
        {children}
      </p>
      {action}
    </div>
  );
}

function ProductMemoryChecklist({
  items,
}: {
  items: Array<{ done: boolean; label: string }>;
}) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <p
          key={item.label}
          className={`text-[16px] tracking-[-0.01em] ${
            item.done ? "text-foreground" : "text-secondary/70"
          }`}
        >
          {item.done ? "✓" : "○"} {item.label}
        </p>
      ))}
    </div>
  );
}

function ChevronToggle({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={`shrink-0 text-secondary transition-transform duration-200 ${
        open ? "rotate-180" : ""
      }`}
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function formatPublicUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}

function logGalleryGenerationError(
  slot: { provider: string; index: number },
  error: unknown,
) {
  const err = ensureError(error);
  console.log("[gallery] generation error", {
    provider: slot.provider,
    index: slot.index,
    error: err,
    message: err.message,
    stack: err.stack,
  });
}

function providerDisplayLabel(provider: ProviderName): string {
  return provider === "openai" ? "OpenAI" : "Gemini";
}

function createProviderFailedJobImage(
  provider: ProviderName,
  prompt: string,
  promptNumber: number,
  parsed: ParsedProviderError,
): JobImage {
  return createFailedJobImage(
    provider,
    prompt,
    promptNumber,
    parsed.userMessage,
    toJobImageProviderError(parsed),
  );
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

function ProductPreservationPanel({ product }: { product: Product }) {
  const primary = getPrimaryProductImage(product.productImages);
  const hasCutout = hasExactProductAsset(product.exactProductAsset);
  const lockedLines = hasLockedProductAttributes(
    product.exactProductAsset.lockedAttributes,
  )
    ? lockedAttributesSummary(product.exactProductAsset.lockedAttributes)
    : hasProductVisualDna(product.productVisualDna)
      ? lockedAttributesSummary({
          silhouette: product.productVisualDna.silhouette,
          materials: product.productVisualDna.materials,
          colors: product.productVisualDna.colors,
          construction: product.productVisualDna.construction,
          proportions: product.productVisualDna.proportions,
        })
      : [];

  const prepComplete: Record<string, boolean> = {
    "master-asset": Boolean(primary),
    "background-removal": hasCutout,
    "lock-attributes": lockedLines.length > 0,
  };

  return (
    <div className="rounded-xl border border-accent/20 bg-accent/5 px-4 py-4">
      <p className="text-[13px] font-medium text-accent">Product Preservation</p>
      <p className="mt-1 text-[12px] leading-relaxed text-muted">
        {EXACT_PRODUCT_MODE_DESCRIPTION}
      </p>
      <div className="mt-3 space-y-2">
        {PRODUCT_PRESERVATION_WORKFLOW.map((step) => {
          const isPrepStep = step.id in prepComplete;
          const complete = isPrepStep
            ? prepComplete[step.id]
            : false;

          return (
            <div key={step.id} className="text-[12px] text-secondary">
              <p>
                {complete ? "✓" : "○"} {step.label}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                {step.description}
              </p>
            </div>
          );
        })}
      </div>
      {lockedLines.length > 0 && (
        <div className="mt-4 rounded-lg border border-border bg-surface px-3 py-3">
          <p className="text-[12px] font-medium text-foreground">
            Locked attributes
          </p>
          <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-secondary">
            {lockedLines.map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        {EXACT_PRODUCT_SAFETY_CHECK_HINT}
      </p>
    </div>
  );
}

function ExpandableProductRules({
  product,
  hydrated,
  onManageAssets,
}: {
  product: Product;
  hydrated: boolean;
  onManageAssets?: () => void;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const hasVisualDna = hasProductVisualDna(product.productVisualDna);
  const hasMemory = hasProductMemory(product.productMemory);
  const hasAttributes = hasProductAttributes(product);
  const analysisSummary = productAnalysisSummary(product.analysis, product);
  const memoryStatus = productMemoryStatus(product);
  const imageCount = product.productImages.length;
  const confidence =
    product.productMemory.confidence ||
    product.analysis.confidenceScore ||
    null;
  const lastAnalyzedLabel = formatLastAnalyzed(
    product.lastAnalyzed || product.analysis.lastAnalyzedAt,
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-surface/20 p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
          Product status
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-secondary/90">
          {analysisSummary}
        </p>
        {productNeedsImageAnalysis(product) && (
          <div className="mt-4">
            <StepRequiredNotice>
              {PRODUCT_IMAGES_MISSING_WARNING}
            </StepRequiredNotice>
          </div>
        )}
      </div>

          {(memoryStatus.imagesDownloaded ||
        memoryStatus.visualDnaAnalyzed ||
        memoryStatus.memoryCreated ||
        hasExactProductAsset(product.exactProductAsset)) && (
        <div className="mt-4 space-y-3 rounded-xl border border-border/80 bg-surface/30 px-5 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
            Product Memory
          </p>
          <ProductMemoryChecklist
            items={[
              {
                done: memoryStatus.imagesDownloaded,
                label:
                  imageCount > 0
                    ? `Images downloaded (${imageCount})`
                    : "Images downloaded",
              },
              {
                done: memoryStatus.visualDnaAnalyzed,
                label: "Visual DNA analyzed",
              },
              {
                done: memoryStatus.memoryCreated,
                label: "Product Memory created",
              },
              {
                done: hasExactProductAsset(product.exactProductAsset),
                label: "Product cutout ready (preservation)",
              },
            ]}
          />
          {(confidence !== null || lastAnalyzedLabel) && (
            <p className="text-[12px] text-muted">
              {confidence !== null && `${confidence}% confidence`}
              {confidence !== null && lastAnalyzedLabel && " · "}
              {lastAnalyzedLabel && `Last analyzed ${lastAnalyzedLabel}`}
            </p>
          )}
        </div>
      )}

      {product.productImages.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
              Product Images
            </p>
            {onManageAssets && (
              <button
                type="button"
                onClick={onManageAssets}
                className="text-[12px] font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Manage Assets
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {product.productImages.map((image) => (
              <div
                key={image.id}
                className={`overflow-hidden rounded-lg border bg-surface ${
                  image.enabled === false
                    ? "border-border opacity-50"
                    : image.isPrimary
                      ? "border-accent/40"
                      : "border-border"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productImageDisplaySrc(image)}
                  alt={`${product.name} ${image.role}`}
                  className="aspect-square w-full object-cover"
                />
                <p className="px-2 py-1 text-[10px] uppercase tracking-[0.08em] text-muted">
                  {image.isPrimary ? "primary" : image.role}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasVisualDna && (
        <div className="mt-4 overflow-hidden rounded-lg border border-emerald-500/20 bg-emerald-500/5">
          <div className="border-b border-emerald-500/10 px-4 py-3">
            <p className="text-[13px] font-medium text-emerald-300">
              Locked Product Attributes
            </p>
            <p className="mt-1 text-[12px] text-muted">
              Fixed during Exact Product compositing — never redrawn
            </p>
          </div>
          <div className="space-y-3 px-4 py-4">
            {PRODUCT_VISUAL_DNA_FIELDS.map(({ key, label }) => {
              const value = product.productVisualDna[key].trim();
              if (!value) return null;
              return (
                <p
                  key={key}
                  className="text-[14px] leading-relaxed text-secondary"
                >
                  <span className="font-medium text-foreground">{label}</span>
                  {" · "}
                  {value}
                </p>
              );
            })}
          </div>
        </div>
      )}

      {hasMemory && (
        <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface px-4 py-4">
          <p className="text-[13px] font-medium text-foreground">
            Preserve Features
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-secondary">
            {product.productMemory.preserveFeatures.join(", ")}
          </p>
        </div>
      )}

      {hasAttributes && (
        <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface">
          <button
            type="button"
            onClick={() => setAdvancedOpen((current) => !current)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-hover"
          >
            <span className="text-[13px] font-medium text-secondary">
              Show Advanced Attributes
            </span>
            <ChevronToggle open={advancedOpen} />
          </button>
          {advancedOpen && (
            <div className="space-y-3 border-t border-divider px-4 py-4">
              {PRODUCT_ADVANCED_FIELDS.map((field) => {
                const value =
                  field.key === "name"
                    ? product.name.trim()
                    : product[field.key].trim();
                if (!value) return null;
                return (
                  <p
                    key={field.key}
                    className="text-[14px] leading-relaxed text-secondary"
                  >
                    <span className="font-medium text-foreground">
                      {field.label}
                    </span>
                    {" · "}
                    {value}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PresetChip({
  preset,
  active,
  onSelect,
  onEdit,
  onDelete,
}: {
  preset: GenerationPreset;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        onClick={onSelect}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] transition-all ${
          active
            ? "bg-hover text-foreground ring-1 ring-border"
            : "border border-border bg-input text-secondary hover:bg-hover hover:text-foreground"
        }`}
      >
        {preset.name}
      </button>
      <div className="absolute -right-1 -top-1 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          className="rounded-full bg-surface p-1 text-secondary shadow-soft transition-colors hover:text-foreground"
          aria-label={`Edit ${preset.name}`}
        >
          <EditIcon />
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          className="rounded-full bg-surface p-1 text-secondary shadow-soft transition-colors hover:text-red-600"
          aria-label={`Delete ${preset.name}`}
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

function GenerationPresetsPanel({
  workspace,
  activePresetId,
  onApply,
  onSaveCurrent,
  onEdit,
  onDelete,
}: {
  workspace: Workspace;
  activePresetId: string | null;
  onApply: (preset: GenerationPreset) => void;
  onSaveCurrent: () => void;
  onEdit: (presetId: string) => void;
  onDelete: (presetId: string) => void;
}) {
  return (
    <div className="mb-12">
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-[12px] font-medium text-muted">Presets</p>
        <GhostButton onClick={onSaveCurrent}>
          <PlusIcon />
          Save
        </GhostButton>
      </div>

      {workspace.presets.length === 0 ? (
        <p className="text-[12px] text-secondary">
          No presets yet — configure settings and save for quick reuse.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {workspace.presets.map((preset) => (
            <PresetChip
              key={preset.id}
              preset={preset}
              active={activePresetId === preset.id}
              onSelect={() => onApply(preset)}
              onEdit={() => onEdit(preset.id)}
              onDelete={() => onDelete(preset.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function matchQualityBadgeClasses(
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

function productMatchBadgeClasses(tier: ReturnType<typeof productMatchTier>): string {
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

function ImageGalleryPanel({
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

function RecentGenerationsPanel({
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

function VisualDnaReferenceCard({
  reference,
  hydrated,
  onEdit,
  onDelete,
}: {
  reference: VisualDnaReference;
  hydrated: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const hasStyleAttributes = hasVisualDnaStyleAttributes(reference);
  const analysisSummary = visualDnaAnalysisSummary(reference);

  return (
    <div className="group relative rounded-xl border border-border bg-card p-5 transition-colors hover:border-border hover:bg-hover">
      <div className="flex items-start justify-between gap-3 pr-10">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-medium tracking-[-0.02em] text-foreground">
            {reference.brandName}
          </p>
          <p className="mt-1 truncate text-[14px] text-secondary">
            {hydrated
              ? formatPublicUrl(reference.url) || "No URL"
              : "\u00A0"}
          </p>
          <p className="mt-2 text-[13px] text-muted">{analysisSummary}</p>
          {reference.referenceMaterialProfile.detectedMaterials.length > 0 && (
            <p className="mt-1 text-[13px] text-secondary">
              Materials in reference imagery:{" "}
              {formatDetectedMaterials(reference)}
            </p>
          )}
          {reference.referenceMaterialProfile.objectTypes.length > 0 && (
            <p className="mt-1 text-[13px] text-muted">
              Objects:{" "}
              {reference.referenceMaterialProfile.objectTypes.slice(0, 4).join(", ")}
            </p>
          )}
          {formatPhotographyProfileSummary(reference.photographyProfile) && (
            <p className="mt-1 text-[13px] text-secondary">
              Photography:{" "}
              {formatPhotographyProfileSummary(reference.photographyProfile)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="rounded-full bg-accent-light px-2.5 py-0.5 text-[12px] font-semibold text-accent">
            {reference.weight}%
          </span>
        </div>
      </div>

      {hasStyleAttributes && (
        <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface">
          <button
            type="button"
            onClick={() => setAdvancedOpen((current) => !current)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-hover"
          >
            <span className="text-[13px] font-medium text-secondary">
              Show Advanced Attributes
            </span>
            <ChevronToggle open={advancedOpen} />
          </button>
          {advancedOpen && (
            <div className="space-y-3 border-t border-divider px-4 py-4">
              {VISUAL_DNA_STYLE_FIELDS.map((field) => {
                const value = reference[field.key].trim();
                if (!value) return null;
                return (
                  <p
                    key={field.key}
                    className="text-[14px] leading-relaxed text-secondary"
                  >
                    <span className="font-medium text-foreground">
                      {field.label}
                    </span>
                    {" · "}
                    {value}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="absolute right-3 top-3 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-hover hover:text-foreground"
          aria-label={`Edit ${reference.brandName}`}
        >
          <EditIcon />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-red-500/10 hover:text-red-400"
          aria-label={`Delete ${reference.brandName}`}
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

function VisualDnaPanel({
  references,
  hydrated,
  onAdd,
  onEdit,
  onDelete,
}: {
  references: VisualDnaReference[];
  hydrated: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const totalWeight = totalVisualDnaWeight(references);
  const isValid = isVisualDnaValid(references);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <span
          className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
            isValid
              ? "bg-accent-light text-accent"
              : "bg-amber-500/10 text-amber-400"
          }`}
        >
          {totalWeight}% / 100%
        </span>
        <GhostButton onClick={onAdd}>
          <PlusIcon />
          Add Reference
        </GhostButton>
      </div>

      {!isValid && references.length > 0 && (
        <p className="text-[13px] text-amber-400">
          Reference weights must total exactly 100% before generating.
        </p>
      )}

      {references.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center">
          <p className="text-[14px] text-secondary">
            Add a reference with brand name, website URL, and weight — then
            analyze to extract visual style automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {references.map((reference) => (
            <VisualDnaReferenceCard
              key={reference.id}
              reference={reference}
              hydrated={hydrated}
              onEdit={() => onEdit(reference.id)}
              onDelete={() => onDelete(reference.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function WeightedStyleSummaryPanel({
  summary,
  isValid,
}: {
  summary: WeightedStyleSummary | null;
  isValid: boolean;
}) {
  if (!summary || !isValid) return null;

  const rows: { label: string; value: string }[] = [
    { label: "Lighting", value: summary.lighting },
    { label: "Composition", value: summary.composition },
    { label: "Background", value: summary.background },
    { label: "Color", value: summary.color },
    { label: "Material", value: summary.material },
    { label: "Mood", value: summary.mood },
  ].filter((row) => row.value);

  return (
    <div className="mb-6 rounded-xl border border-border bg-card p-5">
      <div className="mb-4">
        <p className="text-[13px] font-medium text-secondary">
          Weighted Style Summary
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Final blended Visual DNA injected into every generated prompt.
        </p>
      </div>
      <dl className="space-y-4">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 sm:grid-cols-[100px_1fr]">
            <dt className="text-[13px] font-medium text-secondary">
              {row.label}
            </dt>
            <dd className="text-[14px] leading-relaxed text-foreground">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────────── */

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(INITIAL_WORKSPACES);
  const skipWorkspacePersist = useRef(true);
  const analysisPersistMeta = useRef<AnalysisPersistMeta | null>(null);
  const generationActiveRef = useRef(false);
  const [modal, setModal] = useState<ModalMode>({ type: "closed" });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPrompts, setGeneratedPrompts] = useState<string[]>([]);
  const [generationJobs, setGenerationJobs] = useState<GenerationJob[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<JobImage[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState({
    current: 0,
    total: 0,
  });
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [galleryNotice, setGalleryNotice] = useState<string | null>(null);
  const [generationPhase, setGenerationPhase] = useState<
    "idle" | "prompts" | "images"
  >("idle");
  const [campaignPipeline, setCampaignPipeline] =
    useState<CampaignPipelineSteps | null>(null);
  const [providerSettings, setProviderSettings] = useState<ProviderSettings>(
    () => ({ ...EMPTY_PROVIDER_SETTINGS }),
  );
  const [providerSettingsDraft, setProviderSettingsDraft] = useState(() =>
    createEmptyProviderSettingsDraft(),
  );
  const [openAiEnvConfigured, setOpenAiEnvConfigured] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [developerModeEnabled, setDeveloperModeEnabledState] = useState(false);
  const [campaignProductImages, setCampaignProductImages] = useState<
    ProductImage[]
  >([]);
  const [campaignProductGroups, setCampaignProductGroups] = useState<
    ProductGroup[]
  >([]);
  const [campaignCreativeReferences, setCampaignCreativeReferences] = useState<
    CreativeReferenceImage[]
  >([]);
  const [campaignReferenceDna, setCampaignReferenceDna] =
    useState<ReferenceDna>(EMPTY_REFERENCE_DNA);
  const [campaignProductScaleMatches, setCampaignProductScaleMatches] =
    useState<ProductScaleMatchResult[]>([]);
  const [campaignImportedProductUrls, setCampaignImportedProductUrls] = useState<
    string[]
  >([]);
  const [campaignProductUrl, setCampaignProductUrl] = useState("");
  const [campaignReferenceBrandUrl, setCampaignReferenceBrandUrl] =
    useState("");
  const [campaignReferenceBrand, setCampaignReferenceBrand] =
    useState<CampaignReferenceBrand | null>(null);
  const [campaignSettings, setCampaignSettings] =
    useState<CampaignGenerationSettings>(DEFAULT_CAMPAIGN_SETTINGS);
  const [providerQuotaStatus, setProviderQuotaStatus] = useState<
    Partial<Record<ProviderName, ParsedProviderError>>
  >({});
  const [visualDnaShowAdvanced, setVisualDnaShowAdvanced] = useState(false);
  const [isAnalyzingVisualDnaDraft, setIsAnalyzingVisualDnaDraft] =
    useState(false);
  const [productShowAdvanced, setProductShowAdvanced] = useState(false);
  const [isAnalyzingProductDraft, setIsAnalyzingProductDraft] = useState(false);
  const [isReanalyzingProductDraft, setIsReanalyzingProductDraft] =
    useState(false);
  const [isUploadingProductImages, setIsUploadingProductImages] =
    useState(false);
  const productImageUploadInputRef = useRef<HTMLInputElement>(null);
  const [productAnalysisError, setProductAnalysisError] = useState<string | null>(
    null,
  );
  const [isReanalyzingAssets, setIsReanalyzingAssets] = useState(false);
  const [assetDraft, setAssetDraft] = useState<ProductImage[]>([]);
  const promptsPanelRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<FormState>(() => ({
    workspaceId: INITIAL_WORKSPACES[0].id,
    productId: INITIAL_WORKSPACES[0].products[0].id,
    creativeType: "product-photography",
    visualDirection: "clean-minimal",
    outputQuality: "2k",
    aspectRatio: "1:1",
    outputCount: 12,
    generationMode: "production",
    productFidelity: DEFAULT_PRODUCT_FIDELITY,
    model: "both",
    notes: "",
  }));

  const [workspaceDraft, setWorkspaceDraft] = useState({
    name: "",
    websiteUrl: "",
    ...EMPTY_WORKSPACE_RULES,
  });

  const [productDraft, setProductDraft] = useState({
    productUrl: "",
    name: "",
    ...EMPTY_PRODUCT_RULES,
    productImages: [] as ProductImage[],
    productVisualDna: EMPTY_PRODUCT_VISUAL_DNA,
    productMemory: EMPTY_PRODUCT_MEMORY,
    exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
    lastAnalyzed: "",
    analysisDiagnostics: undefined as ProductAnalysisDiagnostics | undefined,
    analysis: createManualProductAnalysis(),
  });

  const [presetDraft, setPresetDraft] = useState<PresetDraft>({
    name: "",
    creativeType: "product-photography",
    visualDirection: "clean-minimal",
    notes: "",
    aspectRatio: "1:1",
    outputQuality: "2k",
  });

  const [visualDnaDraft, setVisualDnaDraft] = useState<VisualDnaDraft>({
    url: "",
    brandName: "",
    weight: 100,
    ...EMPTY_VISUAL_DNA_STYLE,
    referenceMaterialProfile: { ...EMPTY_REFERENCE_MATERIAL_PROFILE },
    photographyProfile: { ...EMPTY_PHOTOGRAPHY_PROFILE },
    analysis: createManualVisualAnalysis(),
  });

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === form.workspaceId),
    [workspaces, form.workspaceId],
  );

  const activeProduct = useMemo(
    () => activeWorkspace?.products.find((p) => p.id === form.productId),
    [activeWorkspace, form.productId],
  );

  const productDiagnosticsInput = useMemo(() => {
    if (!activeProduct || !activeWorkspace) return null;

    return {
      id: activeProduct.id,
      name: activeProduct.name,
      productUrl: activeProduct.productUrl,
      productImages: activeProduct.productImages,
      productVisualDna: activeProduct.productVisualDna,
      productMemory: activeProduct.productMemory,
      exactProductAsset: activeProduct.exactProductAsset,
      lastAnalyzed: activeProduct.lastAnalyzed,
      analysisDiagnostics: activeProduct.analysisDiagnostics,
      workspaceImageCount: activeProduct.productImages.length,
      localStorageImageCount: mounted
        ? getStoredProductImageCount(activeWorkspace.id, activeProduct.id)
        : null,
      generationJobs,
      workspaceName: activeWorkspace.name,
    };
  }, [activeProduct, activeWorkspace, generationJobs, mounted]);

  const activePresetId = useMemo(() => {
    if (!activeWorkspace) return null;
    const match = activeWorkspace.presets.find((p) =>
      presetMatchesForm(p, form),
    );
    return match?.id ?? null;
  }, [activeWorkspace, form]);

  const activePresetName = useMemo(() => {
    if (!activeWorkspace || !activePresetId) return null;
    return activeWorkspace.presets.find((p) => p.id === activePresetId)?.name ?? null;
  }, [activeWorkspace, activePresetId]);

  const visualDnaSummary = useMemo(
    () =>
      activeWorkspace
        ? buildWeightedStyleSummary(activeWorkspace.visualDnaReferences)
        : null,
    [activeWorkspace],
  );

  const visualDnaValid = useMemo(
    () =>
      activeWorkspace
        ? isVisualDnaValid(activeWorkspace.visualDnaReferences)
        : false,
    [activeWorkspace],
  );

  const projectedVisualDnaTotal = useMemo(() => {
    if (!activeWorkspace || modal.type !== "visual-dna") return 0;
    const others = activeWorkspace.visualDnaReferences.filter(
      (r) => r.id !== modal.editingId,
    );
    return totalVisualDnaWeight(others) + visualDnaDraft.weight;
  }, [activeWorkspace, modal, visualDnaDraft.weight]);

  useEffect(() => {
    if (skipWorkspacePersist.current) {
      skipWorkspacePersist.current = false;
      return;
    }
    if (!mounted) return;
    persistWorkspaces(
      workspaces,
      analysisPersistMeta.current
        ? { analysisProduct: analysisPersistMeta.current }
        : undefined,
    );
    analysisPersistMeta.current = null;
    console.log("[workspace] persisted", { count: workspaces.length });
  }, [workspaces, mounted]);

  useEffect(() => {
    const storedWorkspaces = loadWorkspaces(INITIAL_WORKSPACES);
    setWorkspaces(storedWorkspaces);
    setGenerationJobs(recoverStrandedGenerationJobs());
    setProviderSettings(loadProviderSettings());
    setDeveloperModeEnabledState(loadDeveloperModeEnabled());
    setForm((prev) => {
      const workspace =
        storedWorkspaces.find((workspaceItem) => workspaceItem.id === prev.workspaceId) ??
        storedWorkspaces[0];
      if (!workspace) return prev;

      const product =
        workspace.products.find((productItem) => productItem.id === prev.productId) ??
        workspace.products[0];

      return {
        ...prev,
        workspaceId: workspace.id,
        productId: product?.id ?? "",
      };
    });
    setMounted(true);

    fetch("/api/provider-status")
      .then((response) => response.json())
      .then((payload: { openAiEnvConfigured?: boolean }) => {
        setOpenAiEnvConfigured(Boolean(payload.openAiEnvConfigured));
      })
      .catch(() => setOpenAiEnvConfigured(false));

    function refreshProviderSettings() {
      setProviderSettings(loadProviderSettings());
    }

    window.addEventListener("focus", refreshProviderSettings);
    window.addEventListener("storage", refreshProviderSettings);
    function refreshDeveloperMode() {
      setDeveloperModeEnabledState(loadDeveloperModeEnabled());
    }
    window.addEventListener("orbi-developer-mode-change", refreshDeveloperMode);
    return () => {
      window.removeEventListener("focus", refreshProviderSettings);
      window.removeEventListener("storage", refreshProviderSettings);
      window.removeEventListener("orbi-developer-mode-change", refreshDeveloperMode);
    };
  }, []);

  const missingProviders = useMemo(
    () =>
      getMissingProviders(
        form.model,
        providerSettings,
        openAiEnvConfigured,
      ),
    [form.model, providerSettings, openAiEnvConfigured],
  );

  const openAiConnected = isOpenAiConnected(
    providerSettings,
    openAiEnvConfigured,
  );
  const geminiConnected = isGeminiConnected(providerSettings);

  const resolvedCampaignModel = useMemo(
    () =>
      resolveCampaignProviderModel(campaignSettings.provider, {
        openAiConnected,
        geminiConnected,
      }),
    [campaignSettings.provider, openAiConnected, geminiConnected],
  );

  const generationReadiness = useMemo(
    () =>
      validateGenerationReadiness({
        model: resolvedCampaignModel,
        settings: providerSettings,
        openAiEnvConfigured,
      }),
    [resolvedCampaignModel, providerSettings, openAiEnvConfigured],
  );

  const campaignSessionId = `campaign-${form.workspaceId}`;

  const activeProviderQuota = useMemo(() => {
    if (form.model === "openai") return providerQuotaStatus.openai ?? null;
    if (form.model === "gemini") return providerQuotaStatus.gemini ?? null;
    return providerQuotaStatus.gemini ?? providerQuotaStatus.openai ?? null;
  }, [form.model, providerQuotaStatus]);

  function recordProviderFailure(
    provider: ProviderName,
    error: unknown,
  ): ParsedProviderError {
    const parsed = resolveCaughtProviderError(provider, error);
    if (parsed.kind === "quota_exhausted") {
      setProviderQuotaStatus((prev) => ({ ...prev, [provider]: parsed }));
    }
    return parsed;
  }

  const effectiveCampaignType = useMemo(
    () =>
      resolveEffectiveCampaignType(campaignProductGroups, campaignSettings),
    [campaignProductGroups, campaignSettings],
  );

  const latestLightingRealismScore = useMemo(
    () =>
      generatedImages.find((image) => image.lightingRealismScore)
        ?.lightingRealismScore ?? null,
    [generatedImages],
  );

  const latestReflectionRealismScore = useMemo(
    () =>
      generatedImages.find((image) => image.reflectionRealismScore)
        ?.reflectionRealismScore ?? null,
    [generatedImages],
  );

  const latestEnvironmentalIntegrationScore = useMemo(
    () =>
      generatedImages.find((image) => image.environmentalIntegrationScore)
        ?.environmentalIntegrationScore ?? null,
    [generatedImages],
  );

  const latestAestheticQualityScore = useMemo(
    () =>
      generatedImages.find((image) => image.aestheticQualityScore)
        ?.aestheticQualityScore ?? null,
    [generatedImages],
  );

  const refreshCampaignProductGroups = useCallback(
    async (
      images: ProductImage[],
      productDetection: ProductDetectionMode,
      productUrl?: string,
    ) => {
      if (images.length === 0) {
        setCampaignProductGroups([]);
        return;
      }

      const result = await analyzeUploadedProductGroups({
        images,
        apiKey: providerSettings.openai.apiKey.trim() || undefined,
        geminiApiKey: providerSettings.gemini.apiKey.trim() || undefined,
        productUrl,
        productDetection,
      });
      setCampaignProductGroups(result.groups);
    },
    [providerSettings.openai.apiKey, providerSettings.gemini.apiKey],
  );

  const handleProductDetectionChange = useCallback(
    (productDetection: ProductDetectionMode) => {
      setCampaignSettings((previous) => ({
        ...previous,
        productDetection,
        campaignTypeOverride: "automatic",
      }));
      void refreshCampaignProductGroups(
        campaignProductImages,
        productDetection,
        campaignProductUrl,
      );
    },
    [
      campaignProductImages,
      campaignProductUrl,
      refreshCampaignProductGroups,
    ],
  );

  const handleCampaignTypeOverrideChange = useCallback(
    (campaignTypeOverride: CampaignTypeOverride) => {
      setCampaignSettings((previous) => ({
        ...previous,
        campaignTypeOverride,
      }));
    },
    [],
  );

  const clearCampaignProducts = useCallback(() => {
    setCampaignProductImages([]);
    setCampaignProductGroups([]);
    setCampaignImportedProductUrls([]);
    setCampaignProductScaleMatches([]);
    setCampaignSettings((previous) => ({
      ...previous,
      campaignTypeOverride: "automatic",
    }));
  }, []);

  const handleReferenceBrandRemove = useCallback(() => {
    logReferenceBrandRemoved();
    const cleared = clearedCampaignReferenceBrandState();
    setCampaignReferenceBrandUrl(cleared.referenceBrandUrl);
    setCampaignReferenceBrand(cleared.referenceBrand);
    setCampaignCreativeReferences((previous) => {
      const next = previous.filter((image) => image.source !== "brand-import");
      if (next.length === 0) {
        setCampaignReferenceDna(EMPTY_REFERENCE_DNA);
      }
      return next;
    });
    setCampaignSettings((previous) => ({
      ...previous,
      styleMergeInfluence: DEFAULT_CAMPAIGN_SETTINGS.styleMergeInfluence,
    }));
  }, []);

  const patchForm = useCallback((patch: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    if (!activeWorkspace) return;
    const productExists = activeWorkspace.products.some(
      (p) => p.id === form.productId,
    );
    if (!productExists) {
      const first = activeWorkspace.products[0];
      patchForm({
        productId: first?.id ?? "",
      });
    }
  }, [activeWorkspace, form.productId, patchForm]);

  function openWorkspaceModal(editingId?: string) {
    if (editingId) {
      const ws = workspaces.find((w) => w.id === editingId);
      if (ws) {
        setWorkspaceDraft({
          name: ws.name,
          websiteUrl: ws.websiteUrl,
          brandDescription: ws.brandDescription,
          aestheticKeywords: ws.aestheticKeywords,
          avoidKeywords: ws.avoidKeywords,
          materials: ws.materials,
        });
      }
      console.log("[workspace] modal opened", { mode: "edit", editingId });
    } else {
      console.log("[workspace] create clicked");
      setWorkspaceDraft({
        name: "",
        websiteUrl: "",
        ...EMPTY_WORKSPACE_RULES,
      });
      console.log("[workspace] modal opened", { mode: "create" });
    }
    setModal({ type: "workspace", editingId });
  }

  function openProductAssetManager(productId: string) {
    const product = activeWorkspace?.products.find((p) => p.id === productId);
    if (!product) return;
    setAssetDraft(product.productImages);
    setModal({ type: "product-assets", productId });
  }

  function saveProductAssets() {
    if (!activeWorkspace || modal.type !== "product-assets") return;

    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspace.id
          ? {
              ...w,
              products: w.products.map((p) =>
                p.id === modal.productId
                  ? {
                      ...p,
                      productImages: assetDraft,
                      exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
                    }
                  : p,
              ),
            }
          : w,
      ),
    );
    setModal({ type: "closed" });
  }

  async function reanalyzeProductAssets() {
    if (!activeWorkspace || modal.type !== "product-assets") return;

    const product = activeWorkspace.products.find(
      (p) => p.id === modal.productId,
    );
    if (!product?.productUrl.trim()) return;

    setIsReanalyzingAssets(true);
    try {
      const openaiApiKey = providerSettings.openai.apiKey.trim() || undefined;
      const result = await reanalyzeProductVision(
        product.productUrl,
        assetDraft,
        openaiApiKey,
      );

      const analyzedAt =
        result.product.lastAnalyzed ?? new Date().toISOString();

      setAssetDraft(result.product.productImages ?? assetDraft);

      const savedProduct = mergeAnalyzedProductFields(product, {
        ...result.product,
        lastAnalyzed: analyzedAt,
      });
      const productWithAnalysis = {
        ...savedProduct,
        analysis: createAnalyzedProductAnalysis(result.confidenceScore),
      };

      console.log(
        "[analysis] saving",
        productWithAnalysis.id,
        productWithAnalysis.productImages.length,
      );
      analysisPersistMeta.current = {
        name: productWithAnalysis.name,
        imageCount: productWithAnalysis.productImages.length,
      };

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id
            ? {
                ...w,
                products: w.products.map((p) =>
                  p.id === modal.productId ? productWithAnalysis : p,
                ),
              }
            : w,
        ),
      );
    } catch (error) {
      console.log("[product] reanalysis error", ensureError(error));
    } finally {
      setIsReanalyzingAssets(false);
    }
  }

  function openProductModal(editingId?: string) {
    setProductShowAdvanced(false);
    setIsAnalyzingProductDraft(false);

    if (editingId && activeWorkspace) {
      const prod = activeWorkspace.products.find((p) => p.id === editingId);
      if (prod) {
        setProductDraft({
          productUrl: prod.productUrl,
          name: prod.name,
          productDescription: prod.productDescription,
          materials: prod.materials,
          visualDetails: prod.visualDetails,
          themes: prod.themes,
          avoidKeywords: prod.avoidKeywords,
          productImages: prod.productImages,
          productVisualDna: prod.productVisualDna,
          productMemory: prod.productMemory,
          exactProductAsset: prod.exactProductAsset,
          lastAnalyzed: prod.lastAnalyzed,
          analysisDiagnostics: prod.analysisDiagnostics,
          analysis: prod.analysis,
        });
      }
    } else {
      setProductDraft({
        productUrl: "",
        name: "",
        ...EMPTY_PRODUCT_RULES,
        productImages: [],
        productVisualDna: EMPTY_PRODUCT_VISUAL_DNA,
        productMemory: EMPTY_PRODUCT_MEMORY,
        exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
        lastAnalyzed: "",
        analysisDiagnostics: undefined,
        analysis: createManualProductAnalysis(),
      });
    }
    setModal({ type: "product", editingId });
  }

  function saveWorkspace() {
    const {
      name,
      websiteUrl,
      brandDescription,
      aestheticKeywords,
      avoidKeywords,
      materials,
    } = workspaceDraft;
    if (!name.trim()) return;

    const rules: WorkspaceRules = {
      brandDescription: brandDescription.trim(),
      aestheticKeywords: aestheticKeywords.trim(),
      avoidKeywords: avoidKeywords.trim(),
      materials: materials.trim(),
    };

    if (modal.type === "workspace" && modal.editingId) {
      console.log("[workspace] saving", name.trim());
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === modal.editingId
            ? {
                ...w,
                name: name.trim(),
                websiteUrl: websiteUrl.trim(),
                ...rules,
              }
            : w,
        ),
      );
      console.log("[workspace] saved", modal.editingId);
    } else {
      console.log("[workspace] saving", name.trim());
      const newId = uid("ws");
      const newWorkspace: Workspace = {
        id: newId,
        name: name.trim(),
        websiteUrl: websiteUrl.trim(),
        ...rules,
        products: [],
        presets: [],
        visualDnaReferences: [],
      };
      setWorkspaces((prev) => [...prev, newWorkspace]);
      patchForm({ workspaceId: newId, productId: "" });
      console.log("[workspace] saved", newId);
    }
    setModal({ type: "closed" });
  }

  function saveProduct() {
    if (!activeWorkspace || !productDraft.name.trim()) return;

    const rules: ProductRules = {
      productDescription: productDraft.productDescription.trim(),
      materials: productDraft.materials.trim(),
      visualDetails: productDraft.visualDetails.trim(),
      themes: productDraft.themes.trim(),
      avoidKeywords: productDraft.avoidKeywords.trim(),
    };

    const productData = {
      name: productDraft.name.trim(),
      productUrl: productDraft.productUrl.trim(),
      ...rules,
      productImages: productDraft.productImages,
      productVisualDna: productDraft.productVisualDna,
      productMemory: productDraft.productMemory,
      exactProductAsset: productDraft.exactProductAsset,
      lastAnalyzed: productDraft.lastAnalyzed,
      analysis: productDraft.analysis,
    };

    console.log(
      "[analysis] saving product",
      productData.productImages?.length ?? 0,
      "images",
    );

    if (modal.type === "product" && modal.editingId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id
            ? {
                ...w,
                products: w.products.map((p) => {
                  if (p.id !== modal.editingId) return p;

                  const updatedProduct = {
                    ...mergeAnalyzedProductFields(p, productData),
                    productUrl: productData.productUrl,
                    exactProductAsset: productData.exactProductAsset,
                    analysis: productData.analysis,
                  };
                  return updatedProduct;
                }),
              }
            : w,
        ),
      );
    } else {
      const workspaceId = activeWorkspace.id;
      const newId = uid("prod");
      const newProduct: Product = { id: newId, ...productData };

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? { ...w, products: [...w.products, newProduct] }
            : w,
        ),
      );
      setForm((prev) => ({ ...prev, productId: newId }));
    }
    setModal({ type: "closed" });
  }

  async function analyzeProductDraft() {
    if (!productDraft.productUrl.trim() || isAnalyzingProductDraft) return;

    setIsAnalyzingProductDraft(true);
    setProductAnalysisError(null);
    setProductDraft((draft) => ({
      ...draft,
      analysis: {
        ...draft.analysis,
        sourceMode: "analyzed",
        status: "analyzing",
      },
    }));

    try {
      const openaiApiKey = providerSettings.openai.apiKey.trim() || undefined;
      const explicitProductId =
        modal.type === "product" ? modal.editingId : undefined;

      const existingProduct = activeWorkspace
        ? resolveAnalysisTargetProduct(activeWorkspace.products, {
            explicitProductId,
            formProductId: form.productId,
            activeProductId: activeProduct?.id,
            productUrl: productDraft.productUrl,
          })
        : null;

      const resolvedProductId = existingProduct?.id ?? null;

      const result = await analyzeProductFromUrl(
        productDraft.productUrl,
        openaiApiKey,
        resolvedProductId ?? undefined,
      );

      if (result.analysisWarning) {
        setProductAnalysisError(result.analysisWarning);
      } else {
        setProductAnalysisError(null);
      }

      const analysisRecord = result.analysisAvailable
        ? createAnalyzedProductAnalysis(result.confidenceScore)
        : {
            sourceMode: "manual" as const,
            status: "idle" as const,
            lastAnalyzedAt: null,
            confidenceScore: null,
          };

      if (existingProduct && activeWorkspace) {
        const updatedProduct = {
          ...mergeAnalyzedProductFields(existingProduct, {
            ...result.product,
            analysisDiagnostics:
              result.analysisDiagnostics ?? result.product.analysisDiagnostics,
            lastAnalyzed: result.product.lastAnalyzed ?? "",
          }),
          productUrl: productDraft.productUrl.trim() || existingProduct.productUrl,
          exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
          analysis: analysisRecord,
        };

        console.log(
          "[analysis] saving",
          updatedProduct.id,
          updatedProduct.productImages.length,
        );
        analysisPersistMeta.current = {
          name: updatedProduct.name,
          imageCount: updatedProduct.productImages.length,
        };

        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === activeWorkspace.id
              ? {
                  ...w,
                  products: w.products.map((p) =>
                    p.id === existingProduct.id ? updatedProduct : p,
                  ),
                }
              : w,
          ),
        );

        setProductDraft((draft) => ({
          ...draft,
          productUrl: updatedProduct.productUrl,
          name: updatedProduct.name,
          productDescription: updatedProduct.productDescription,
          materials: updatedProduct.materials,
          visualDetails: updatedProduct.visualDetails,
          themes: updatedProduct.themes,
          avoidKeywords: updatedProduct.avoidKeywords,
          productImages: updatedProduct.productImages,
          productVisualDna: updatedProduct.productVisualDna,
          productMemory: updatedProduct.productMemory,
          exactProductAsset: updatedProduct.exactProductAsset,
          lastAnalyzed: updatedProduct.lastAnalyzed,
          analysisDiagnostics: updatedProduct.analysisDiagnostics,
          analysis: updatedProduct.analysis,
        }));

        if (form.productId !== existingProduct.id) {
          patchForm({ productId: existingProduct.id });
        }
      } else {
        const analyzedProduct = mergeAnalyzedProductFields(
          {
            name: productDraft.name,
            productDescription: productDraft.productDescription,
            materials: productDraft.materials,
            visualDetails: productDraft.visualDetails,
            themes: productDraft.themes,
            avoidKeywords: productDraft.avoidKeywords,
            productImages: productDraft.productImages,
            productVisualDna: productDraft.productVisualDna,
            productMemory: productDraft.productMemory,
            lastAnalyzed: productDraft.lastAnalyzed,
            analysisDiagnostics: productDraft.analysisDiagnostics,
          },
          {
            ...result.product,
            analysisDiagnostics:
              result.analysisDiagnostics ?? result.product.analysisDiagnostics,
          },
        );

        console.log(
          "[analysis] saving",
          resolveProductDraftTargetId(),
          analyzedProduct.productImages.length,
        );

        setProductDraft((draft) => ({
          ...draft,
          ...analyzedProduct,
          exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
          analysis: analysisRecord,
        }));
      }
    } catch (error) {
      const err = ensureError(error);
      console.error("[import] failed", err.message);
      setProductAnalysisError(err.message);
      setProductDraft((draft) => ({
        ...draft,
        analysis: {
          sourceMode: "manual",
          status: "failed",
          lastAnalyzedAt: null,
          confidenceScore: null,
        },
      }));
    } finally {
      setIsAnalyzingProductDraft(false);
    }
  }

  function resolveProductDraftTargetId(): string {
    if (modal.type === "product" && modal.editingId) {
      return modal.editingId;
    }
    if (form.productId) {
      return form.productId;
    }
    return uid("prod");
  }

  function persistProductDraftImages(
    productImages: ProductImage[],
    options?: { resetExactProductAsset?: boolean },
  ) {
    setProductDraft((draft) => ({
      ...draft,
      productImages,
      exactProductAsset: options?.resetExactProductAsset
        ? EMPTY_EXACT_PRODUCT_ASSET
        : draft.exactProductAsset,
    }));

    if (!activeWorkspace || modal.type !== "product" || !modal.editingId) {
      return;
    }

    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspace.id
          ? {
              ...w,
              products: w.products.map((p) =>
                p.id === modal.editingId
                  ? {
                      ...p,
                      productImages,
                      exactProductAsset: options?.resetExactProductAsset
                        ? EMPTY_EXACT_PRODUCT_ASSET
                        : p.exactProductAsset,
                    }
                  : p,
              ),
            }
          : w,
      ),
    );
  }

  async function handleProductImageUpload(files: FileList | null) {
    if (!files?.length || isUploadingProductImages) return;

    setIsUploadingProductImages(true);
    setProductAnalysisError(null);

    try {
      const productId = resolveProductDraftTargetId();
      const uploaded = await uploadProductImageFiles(Array.from(files), {
        productId,
        productUrl: productDraft.productUrl,
        existingImageCount: productDraft.productImages.length,
      });
      const merged = mergeUploadedProductImages(
        productDraft.productImages,
        uploaded,
      );

      persistProductDraftImages(merged, { resetExactProductAsset: true });
    } catch (error) {
      setProductAnalysisError(ensureError(error).message);
    } finally {
      setIsUploadingProductImages(false);
      if (productImageUploadInputRef.current) {
        productImageUploadInputRef.current.value = "";
      }
    }
  }

  async function reanalyzeProductDraft() {
    if (
      !productDraft.productUrl.trim() ||
      productDraft.productImages.length === 0 ||
      isReanalyzingProductDraft
    ) {
      return;
    }

    setIsReanalyzingProductDraft(true);
    setProductAnalysisError(null);

    try {
      const openaiApiKey = providerSettings.openai.apiKey.trim() || undefined;
      const result = await reanalyzeProductVision(
        productDraft.productUrl,
        productDraft.productImages,
        openaiApiKey,
      );

      const analysisRecord = createAnalyzedProductAnalysis(
        result.confidenceScore,
      );
      const analyzedAt = result.product.lastAnalyzed ?? new Date().toISOString();

      const updatedFields = mergeAnalyzedProductFields(
        {
          name: productDraft.name,
          productDescription: productDraft.productDescription,
          materials: productDraft.materials,
          visualDetails: productDraft.visualDetails,
          themes: productDraft.themes,
          avoidKeywords: productDraft.avoidKeywords,
          productImages: productDraft.productImages,
          productVisualDna: productDraft.productVisualDna,
          productMemory: productDraft.productMemory,
          lastAnalyzed: productDraft.lastAnalyzed,
        },
        {
          ...result.product,
          lastAnalyzed: analyzedAt,
        },
      );

      setProductDraft((draft) => ({
        ...draft,
        ...updatedFields,
        exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
        analysis: analysisRecord,
      }));

      if (activeWorkspace && modal.type === "product" && modal.editingId) {
        const savedProduct = {
          ...mergeAnalyzedProductFields(
            activeWorkspace.products.find((p) => p.id === modal.editingId)!,
            {
              ...result.product,
              lastAnalyzed: analyzedAt,
            },
          ),
          exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
          analysis: analysisRecord,
        };

        console.log(
          "[analysis] saving",
          savedProduct.id,
          savedProduct.productImages.length,
        );
        analysisPersistMeta.current = {
          name: savedProduct.name,
          imageCount: savedProduct.productImages.length,
        };

        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === activeWorkspace.id
              ? {
                  ...w,
                  products: w.products.map((p) =>
                    p.id === modal.editingId ? savedProduct : p,
                  ),
                }
              : w,
          ),
        );
      }
    } catch (error) {
      setProductAnalysisError(ensureError(error).message);
    } finally {
      setIsReanalyzingProductDraft(false);
    }
  }

  function openVisualDnaModal(editingId?: string) {
    setVisualDnaShowAdvanced(false);
    setIsAnalyzingVisualDnaDraft(false);

    if (editingId && activeWorkspace) {
      const reference = activeWorkspace.visualDnaReferences.find(
        (r) => r.id === editingId,
      );
      if (reference) {
        setVisualDnaDraft({
          url: reference.url,
          brandName: reference.brandName,
          weight: reference.weight,
          lightingStyle: reference.lightingStyle,
          compositionStyle: reference.compositionStyle,
          backgroundStyle: reference.backgroundStyle,
          colorTreatment: reference.colorTreatment,
          materialTreatment: reference.materialTreatment,
          mood: reference.mood,
          referenceMaterialProfile: reference.referenceMaterialProfile,
          photographyProfile: reference.photographyProfile,
          analysis: reference.analysis,
        });
      }
    } else {
      const remaining = activeWorkspace
        ? Math.max(0, 100 - totalVisualDnaWeight(activeWorkspace.visualDnaReferences))
        : 100;
      setVisualDnaDraft({
        url: "",
        brandName: "",
        weight: remaining || 100,
        ...EMPTY_VISUAL_DNA_STYLE,
        referenceMaterialProfile: { ...EMPTY_REFERENCE_MATERIAL_PROFILE },
        photographyProfile: { ...EMPTY_PHOTOGRAPHY_PROFILE },
        analysis: createManualVisualAnalysis(),
      });
    }
    setModal({ type: "visual-dna", editingId });
  }

  async function analyzeVisualDnaDraft() {
    if (!visualDnaDraft.url.trim() || isAnalyzingVisualDnaDraft) return;

    setIsAnalyzingVisualDnaDraft(true);
    setVisualDnaDraft((draft) => ({
      ...draft,
      analysis: {
        ...draft.analysis,
        sourceMode: "analyzed",
        status: "analyzing",
      },
    }));

    try {
      const openaiApiKey = providerSettings.openai.apiKey.trim() || undefined;
      const result = await analyzeVisualDnaFromWebsite(
        visualDnaDraft.url,
        visualDnaDraft.brandName,
        openaiApiKey,
      );
      setVisualDnaDraft((draft) => ({
        ...draft,
        ...result.style,
        referenceMaterialProfile: result.referenceMaterialProfile,
        photographyProfile: result.photographyProfile,
        analysis: createAnalyzedVisualAnalysis(result.confidenceScore),
      }));
    } catch (error) {
      console.log("[visual-dna] analysis error", ensureError(error));
      setVisualDnaDraft((draft) => ({
        ...draft,
        analysis: {
          sourceMode: "manual",
          status: "failed",
          lastAnalyzedAt: null,
          confidenceScore: null,
        },
      }));
    } finally {
      setIsAnalyzingVisualDnaDraft(false);
    }
  }

  function saveVisualDnaReference() {
    if (!activeWorkspace || !visualDnaDraft.brandName.trim()) return;

    const referenceData: Omit<VisualDnaReference, "id"> = {
      url: visualDnaDraft.url.trim(),
      brandName: visualDnaDraft.brandName.trim(),
      weight: visualDnaDraft.weight,
      lightingStyle: visualDnaDraft.lightingStyle.trim(),
      compositionStyle: visualDnaDraft.compositionStyle.trim(),
      backgroundStyle: visualDnaDraft.backgroundStyle.trim(),
      colorTreatment: visualDnaDraft.colorTreatment.trim(),
      materialTreatment: visualDnaDraft.materialTreatment.trim(),
      mood: visualDnaDraft.mood.trim(),
      referenceMaterialProfile: visualDnaDraft.referenceMaterialProfile,
      photographyProfile: visualDnaDraft.photographyProfile,
      analysis: visualDnaDraft.analysis,
    };

    let nextReferences: VisualDnaReference[];

    if (modal.type === "visual-dna" && modal.editingId) {
      nextReferences = activeWorkspace.visualDnaReferences.map((r) =>
        r.id === modal.editingId ? { ...r, ...referenceData } : r,
      );
    } else {
      nextReferences = [
        ...activeWorkspace.visualDnaReferences,
        { id: uid("vdna"), ...referenceData },
      ];
    }

    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspace.id
          ? { ...w, visualDnaReferences: nextReferences }
          : w,
      ),
    );
    setModal({ type: "closed" });
  }

  function deleteVisualDnaReference(referenceId: string) {
    if (!activeWorkspace) return;
    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspace.id
          ? {
              ...w,
              visualDnaReferences: w.visualDnaReferences.filter(
                (r) => r.id !== referenceId,
              ),
            }
          : w,
      ),
    );
  }

  function openSavePresetModal() {
    setPresetDraft({
      name: "",
      creativeType: form.creativeType,
      visualDirection: form.visualDirection,
      notes: form.notes,
      aspectRatio: form.aspectRatio,
      outputQuality: form.outputQuality,
    });
    setModal({ type: "preset" });
  }

  function openEditPresetModal(presetId: string) {
    if (!activeWorkspace) return;
    const preset = activeWorkspace.presets.find((p) => p.id === presetId);
    if (!preset) return;
    setPresetDraft({
      name: preset.name,
      creativeType: preset.creativeType,
      visualDirection: preset.visualDirection,
      notes: preset.notes,
      aspectRatio: preset.aspectRatio,
      outputQuality: preset.outputQuality,
    });
    setModal({ type: "preset", editingId: presetId });
  }

  function savePreset() {
    if (!activeWorkspace || !presetDraft.name.trim()) return;

    const presetData: PresetDraft = {
      name: presetDraft.name.trim(),
      creativeType: presetDraft.creativeType,
      visualDirection: presetDraft.visualDirection,
      notes: presetDraft.notes.trim(),
      aspectRatio: presetDraft.aspectRatio,
      outputQuality: presetDraft.outputQuality,
    };

    if (modal.type === "preset" && modal.editingId) {
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id
            ? {
                ...w,
                presets: w.presets.map((p) =>
                  p.id === modal.editingId ? { ...p, ...presetData } : p,
                ),
              }
            : w,
        ),
      );
      if (activePresetId === modal.editingId) {
        patchForm({
          creativeType: presetData.creativeType,
          visualDirection: presetData.visualDirection,
          notes: presetData.notes,
          aspectRatio: presetData.aspectRatio,
          outputQuality: presetData.outputQuality,
        });
      }
    } else {
      const newPreset: GenerationPreset = {
        id: uid("preset"),
        ...presetData,
      };
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id
            ? { ...w, presets: [...w.presets, newPreset] }
            : w,
        ),
      );
    }
    setModal({ type: "closed" });
  }

  function deletePreset(presetId: string) {
    if (!activeWorkspace) return;
    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspace.id
          ? { ...w, presets: w.presets.filter((p) => p.id !== presetId) }
          : w,
      ),
    );
  }

  function applyPreset(preset: GenerationPreset) {
    patchForm({
      creativeType: preset.creativeType,
      visualDirection: preset.visualDirection,
      notes: preset.notes,
      aspectRatio: preset.aspectRatio,
      outputQuality: preset.outputQuality,
    });
  }

  function handleWorkspaceChange(workspaceId: string) {
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    patchForm({
      workspaceId,
      productId: ws.products[0]?.id ?? "",
    });
  }

  function openSettingsModal() {
    setProviderSettingsDraft(loadProviderSettings());
    setSettingsSaved(false);
    setModal({ type: "settings" });
  }

  function saveProviderSettingsFromModal() {
    saveProviderSettings(providerSettingsDraft);
    setProviderSettings(providerSettingsDraft);
    setSettingsSaved(true);
    window.setTimeout(() => setSettingsSaved(false), 2000);
  }

  function beginGeneration() {
    console.log("[generate] started");
    generationActiveRef.current = true;
    setIsGenerating(true);
  }

  function resetGenerationLock(reason: string) {
    console.log("[generate] reset", reason);
    setIsGenerating(false);
    setGenerationPhase("idle");
    setGalleryLoading(false);
    generationActiveRef.current = false;
  }

  function commitGenerationHistory(job: GenerationJob) {
    setGenerationJobs(saveGenerationHistory(job));
    setActiveJobId(job.id);
  }

  useEffect(() => {
    if (!mounted || !isGenerating) return;
    if (generationActiveRef.current || galleryLoading) return;

    console.log("[generate] recover stuck generation lock");
    resetGenerationLock("auto-recover");
  }, [mounted, isGenerating, galleryLoading, generationPhase]);

  async function generateJobImages(
    prompts: string[],
    model: ModelChoice,
    aspectRatio: AspectRatio,
    outputQuality: OutputQuality,
    exactProductOptions?: {
      cutoutPath: string;
      primarySourceImage: ProductImage;
      preserveFeatures?: string[];
    },
    productPhotographyOptions?: {
      productImages: ProductImage[];
      primarySourceImage: ProductImage;
      preserveFeatures?: string[];
    },
    brandMatchOptions?: {
      referenceImageUrls: string[];
      visualDnaReferences: VisualDnaReference[];
    },
    isCampaignMode = false,
    campaignOptions?: {
      slotProductImagesByIndex: Map<number, ProductImage[]>;
      slotPreserveFeaturesByIndex: Map<number, string[]>;
      slotProductSurfaceDnaByIndex: Map<number, ProductSurfaceDna>;
      slotProductGroupByIndex: Map<
        number,
        Pick<ProductGroup, "label" | "productVisualDna">
      >;
      creativeReferences: CreativeReferenceImage[];
      referenceLightingDna?: ReferenceLightingDna | null;
      referenceReflectionDna?: ReferenceReflectionDna | null;
      referenceCameraDna?: ReferenceCameraDna | null;
      referenceProductOccupancy?: number;
      sceneBehavior?: SceneBehavior;
      promptStrategy?: CampaignPromptStrategy;
      referenceStyling?: string;
      referenceColorPalette?: string;
    },
  ): Promise<JobImage[]> {
    const assignments = assignPromptsToProviders(prompts, model);
    const resultsByIndex = new Map<number, JobImage>();

    function slotError(index: number): string {
      const assignment = assignments[index];
      if (
        !isProviderConnected(
          assignment.provider,
          providerSettings,
          openAiEnvConfigured,
        )
      ) {
        return `${assignment.provider === "openai" ? "OpenAI" : "Gemini"} is not connected. Add an API key in Provider Settings.`;
      }

      if (assignment.provider === "openai") {
        const openAiSlotsBefore = assignments
          .slice(0, index)
          .filter((item) => item.provider === "openai").length;
        if (openAiSlotsBefore >= OPENAI_IMAGE_LIMIT) {
          return `OpenAI limit is ${OPENAI_IMAGE_LIMIT} images per run.`;
        }
      }

      return "Image generation completed but no image was returned.";
    }

    function buildImages(): JobImage[] {
      return buildJobImagesFromIndex(
        prompts,
        model,
        resultsByIndex,
        slotError,
      );
    }

    const billableSlots = assignments.flatMap((assignment, index) => {
      if (
        !isProviderConnected(
          assignment.provider,
          providerSettings,
          openAiEnvConfigured,
        )
      ) {
        return [];
      }

      if (assignment.provider === "openai") {
        const openAiSlotsBefore = assignments
          .slice(0, index)
          .filter((item) => item.provider === "openai").length;
        if (openAiSlotsBefore >= OPENAI_IMAGE_LIMIT) {
          return [];
        }
      }

      return [{ index, provider: assignment.provider, prompt: assignment.prompt }];
    });

    const totalToGenerate = billableSlots.length;

    console.log("[gallery] generation plan", {
      model,
      promptCount: prompts.length,
      billableCount: totalToGenerate,
      missingProviders,
    });

    if (totalToGenerate === 0) {
      const readiness = validateGenerationReadiness({
        model,
        settings: providerSettings,
        openAiEnvConfigured,
      });
      setGalleryError(
        readiness.message ??
          "No providers are connected. Add API keys in Provider Settings.",
      );
      return buildImages();
    }

    setGalleryLoading(true);
    setGalleryProgress({ current: 0, total: totalToGenerate });
    setGalleryError(null);
    setGalleryNotice(null);

    let progress = 0;
    let generatedRealCount = 0;

    try {
      for (const slot of billableSlots) {
        progress += 1;
        setGalleryProgress({ current: progress, total: totalToGenerate });

        const config = providerSettings[slot.provider];
        console.log("[gallery] provider selected:", slot.provider, {
          index: slot.index,
        });

        try {
          console.log("[gallery] API request started", {
            provider: slot.provider,
            index: slot.index,
            promptPreview: slot.prompt.slice(0, 80),
          });

          const openaiApiKey =
            providerSettings.openai.apiKey.trim() || undefined;
          const slotProductImages =
            campaignOptions?.slotProductImagesByIndex.get(slot.index);
          const slotPreserveFeatures =
            campaignOptions?.slotPreserveFeaturesByIndex.get(slot.index);
          const slotGroupLabel =
            campaignOptions?.slotProductGroupByIndex.get(slot.index)?.label ??
            "unknown";
          const referenceCount = campaignOptions?.creativeReferences.length ?? 0;

          console.log("[campaign]", {
            slot: slot.index + 1,
            productLabel: slotGroupLabel,
            productImageCount: slotProductImages?.length ?? 0,
            referenceCount,
          });

          const activeProductImages = campaignOptions
            ? slotProductImages
            : slotProductImages ?? productPhotographyOptions?.productImages;
          const slotPhotographyOptions =
            activeProductImages && activeProductImages.length > 0
              ? {
                  productImages: activeProductImages,
                  primarySourceImage:
                    getPrimaryProductImage(activeProductImages) ??
                    activeProductImages[0],
                  preserveFeatures:
                    slotPreserveFeatures ??
                    productPhotographyOptions?.preserveFeatures,
                }
              : productPhotographyOptions;

          const useScoring = Boolean(
            exactProductOptions ||
              slotPhotographyOptions ||
              brandMatchOptions,
          );
          const useRetryLoop = Boolean(
            exactProductOptions ||
              slotPhotographyOptions ||
              (isCampaignMode && brandMatchOptions),
          );

          async function fetchGeneratedImage(prompt: string) {
            const response = await fetch("/api/generate-images", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                prompts: [prompt],
                aspectRatio,
                outputQuality,
                provider: slot.provider,
                apiKey: config.apiKey.trim() || undefined,
                modelName: config.modelName,
                exactProduct: exactProductOptions
                  ? { cutoutPath: exactProductOptions.cutoutPath }
                  : undefined,
                productPhotography: slotPhotographyOptions
                  ? {
                      referenceImages: slotPhotographyOptions.productImages,
                    }
                  : undefined,
                creativeReferences: campaignOptions?.creativeReferences.length
                  ? campaignOptions.creativeReferences
                  : undefined,
              }),
            });

            const data = (await response.json()) as GenerationErrorResponse & {
              results?: Array<{
                id: string;
                provider: ProviderName;
                prompt: string;
                src: string;
                createdAt: number;
              }>;
            };

            throwIfProviderGenerationResponseNotOk(
              slot.provider,
              response,
              data,
            );
            return data;
          }

          function buildFinalScoredImage(
            best: ScoredGenerationAttempt,
            scoredAttempts: ScoredGenerationAttempt[],
          ): JobImage {
            const { previousAttempts, retryCount } = partitionScoredAttempts(
              scoredAttempts,
              best,
            );

            let productFidelity = undefined;
            let brandFidelity = undefined;

            if (exactProductOptions || slotPhotographyOptions) {
              const productCandidates: FidelityAttemptCandidate[] =
                scoredAttempts
                  .filter((attempt) => attempt.productMatchScore)
                  .map((attempt) => ({
                    attemptNumber: attempt.attemptNumber,
                    src: attempt.src,
                    prompt: attempt.prompt,
                    productMatchScore: attempt.productMatchScore!,
                  }));
              const bestProduct = selectBestFidelityAttempt(productCandidates);
              if (bestProduct) {
                const partitioned = partitionFidelityAttempts(
                  productCandidates,
                  bestProduct,
                );
                productFidelity = buildProductFidelityMeta({
                  retryCount: partitioned.retryCount,
                  bestScore: bestProduct.productMatchScore.overallScore,
                  allScores: partitioned.allScores,
                  previousAttempts: partitioned.previousAttempts,
                });
              }
            }

            if (brandMatchOptions) {
              const brandCandidates: BrandAttemptCandidate[] = scoredAttempts
                .filter((attempt) => attempt.brandMatchScore)
                .map((attempt) => ({
                  attemptNumber: attempt.attemptNumber,
                  src: attempt.src,
                  prompt: attempt.prompt,
                  brandMatchScore: attempt.brandMatchScore!,
                }));
              const bestBrand = selectBestBrandAttempt(brandCandidates);
              if (bestBrand) {
                const partitioned = partitionBrandAttempts(
                  brandCandidates,
                  bestBrand,
                );
                brandFidelity = buildBrandFidelityMeta({
                  retryCount: partitioned.retryCount,
                  bestScore: bestBrand.brandMatchScore.brandScore,
                  allScores: partitioned.allScores,
                  previousAttempts: partitioned.previousAttempts,
                });
              }
            }

            return {
              ...jobImageFromResult({
                id: `img-${Date.now()}-${slot.index}-${Math.random().toString(36).slice(2, 7)}`,
                provider: slot.provider,
                prompt: best.prompt,
                src: best.src,
                createdAt: Date.now(),
              }),
              productMatchScore: best.productMatchScore,
              productFidelity,
              brandMatchScore: best.brandMatchScore,
              brandFidelity,
              lightingRealismScore: best.lightingRealismScore,
              reflectionRealismScore: best.reflectionRealismScore,
              environmentalIntegrationScore: best.environmentalIntegrationScore,
              aestheticQualityScore: best.aestheticQualityScore,
              finalScore: best.finalScore ?? undefined,
              scoreAttempts: previousAttempts,
              productPreservation:
                exactProductOptions && best.productMatchScore
                  ? toProductPreservationRecord(
                      best.productMatchScore.overallScore,
                    )
                  : undefined,
            };
          }

          const useLightingRealismScoring = Boolean(
            campaignOptions?.referenceLightingDna &&
              hasReferenceLightingDna(campaignOptions.referenceLightingDna),
          );
          const useReflectionRealismScoring = Boolean(
            campaignOptions?.referenceReflectionDna &&
              hasReferenceReflectionDna(campaignOptions.referenceReflectionDna),
          );
          const useEnvironmentalIntegrationScoring = Boolean(
            campaignOptions?.referenceCameraDna &&
              hasReferenceCameraDna(campaignOptions.referenceCameraDna),
          );
          const useAestheticQualityScoring = Boolean(
            campaignOptions?.sceneBehavior === "variations" &&
              campaignOptions.promptStrategy &&
              (campaignOptions.creativeReferences?.length ?? 0) > 0,
          );

          if (useScoring && useRetryLoop) {
            let currentPrompt = slot.prompt;
            const scoredAttempts: ScoredGenerationAttempt[] = [];
            let lastFailedMessage =
              "Image generation completed but no image was returned.";

            for (
              let attempt = 0;
              attempt <= MAX_FIDELITY_RETRIES;
              attempt += 1
            ) {
              if (attempt > 0) {
                setGalleryNotice(
                  exactProductOptions
                    ? `Product preservation safety check failed — regenerating scene (attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1})…`
                    : slotPhotographyOptions
                      ? useEnvironmentalIntegrationScoring
                        ? `Environmental integration below threshold — retrying photograph (attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1})…`
                        : useReflectionRealismScoring
                          ? `Reflection realism below threshold — retrying photograph (attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1})…`
                          : useLightingRealismScoring
                            ? `Lighting realism below threshold — retrying photograph (attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1})…`
                            : `Product match below threshold — retrying photograph (attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1})…`
                      : `Fidelity below threshold — retrying attempt ${attempt + 1} of ${MAX_FIDELITY_RETRIES + 1}…`,
                );
              }

              const data = await fetchGeneratedImage(currentPrompt);
              const result = data.results?.[0];

              if (!result || !isDisplayableImageSrc(result.src)) {
                const parsed = resolveCaughtProviderError(
                  slot.provider,
                  typeof data.error === "string" && data.error.trim()
                    ? new Error(data.error)
                    : new Error(lastFailedMessage),
                );
                if (parsed.kind === "quota_exhausted") {
                  setProviderQuotaStatus((prev) => ({
                    ...prev,
                    [slot.provider]: parsed,
                  }));
                }
                lastFailedMessage = parsed.userMessage;
                break;
              }

              const jobImage = jobImageFromResult({
                ...result,
                prompt: currentPrompt,
              });

              let productMatchScore: ProductMatchScore | undefined;
              let brandMatchScore: BrandMatchScore | undefined;
              let lightingRealismScore: LightingRealismScore | undefined;
              let reflectionRealismScore: ReflectionRealismScore | undefined;
              let environmentalIntegrationScore:
                | EnvironmentalIntegrationScore
                | undefined;
              let aestheticQualityScore: AestheticQualityScore | undefined;

              if (exactProductOptions || slotPhotographyOptions) {
                setGalleryNotice(
                  exactProductOptions
                    ? "Running product preservation safety check…"
                    : "Scoring product match…",
                );
                try {
                  productMatchScore = await scoreProductMatch({
                    sourceImage:
                      exactProductOptions?.primarySourceImage ??
                      slotPhotographyOptions!.primarySourceImage,
                    generatedImageSrc: jobImage.src,
                    preserveFeatures:
                      exactProductOptions?.preserveFeatures ??
                      slotPhotographyOptions?.preserveFeatures,
                    openaiApiKey,
                    mode: slotPhotographyOptions ? "photography" : "preservation",
                    referenceImages: slotPhotographyOptions?.productImages,
                  });
                } catch (scoreError) {
                  console.log(
                    "[product match] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (useLightingRealismScoring && campaignOptions?.referenceLightingDna) {
                setGalleryNotice("Scoring lighting realism…");
                try {
                  lightingRealismScore = await scoreLightingRealism({
                    generatedImageSrc: jobImage.src,
                    referenceLightingDna: campaignOptions.referenceLightingDna,
                    openaiApiKey,
                  });
                } catch (scoreError) {
                  console.log(
                    "[lighting realism] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (
                useReflectionRealismScoring &&
                campaignOptions?.referenceReflectionDna
              ) {
                setGalleryNotice("Scoring reflection realism…");
                try {
                  reflectionRealismScore = await scoreReflectionRealism({
                    generatedImageSrc: jobImage.src,
                    referenceReflectionDna:
                      campaignOptions.referenceReflectionDna,
                    productSurfaceDna:
                      campaignOptions.slotProductSurfaceDnaByIndex.get(
                        slot.index,
                      ) ?? null,
                    openaiApiKey,
                  });
                } catch (scoreError) {
                  console.log(
                    "[reflection realism] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (
                useEnvironmentalIntegrationScoring &&
                campaignOptions?.referenceCameraDna
              ) {
                setGalleryNotice("Scoring environmental integration…");
                try {
                  environmentalIntegrationScore =
                    await scoreEnvironmentalIntegration({
                      generatedImageSrc: jobImage.src,
                      creativeReferences:
                        campaignOptions.creativeReferences ?? [],
                      referenceCameraDna: campaignOptions.referenceCameraDna,
                      referenceLightingDna:
                        campaignOptions.referenceLightingDna ?? null,
                      referenceProductOccupancy:
                        campaignOptions.referenceProductOccupancy,
                      productGroup:
                        campaignOptions.slotProductGroupByIndex.get(
                          slot.index,
                        ) ?? null,
                      openaiApiKey,
                    });
                } catch (scoreError) {
                  console.log(
                    "[environmental integration] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (useAestheticQualityScoring && campaignOptions?.promptStrategy) {
                setGalleryNotice("Scoring aesthetic quality…");
                try {
                  aestheticQualityScore = await scoreAestheticQuality({
                    generatedImageSrc: jobImage.src,
                    promptStrategy: campaignOptions.promptStrategy,
                    referenceStyling: campaignOptions.referenceStyling,
                    referenceColorPalette: campaignOptions.referenceColorPalette,
                    openaiApiKey,
                  });
                } catch (scoreError) {
                  console.log(
                    "[aesthetic quality] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (brandMatchOptions) {
                setGalleryNotice("Scoring brand match…");
                try {
                  brandMatchScore = await scoreBrandMatch({
                    generatedImageSrc: jobImage.src,
                    referenceImageUrls: brandMatchOptions.referenceImageUrls,
                    visualDnaReferences: brandMatchOptions.visualDnaReferences,
                    openaiApiKey,
                  });
                } catch (scoreError) {
                  console.log(
                    "[brand match] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              const scoredAttempt = buildScoredAttempt({
                attemptNumber: attempt + 1,
                src: jobImage.src,
                prompt: currentPrompt,
                productMatchScore,
                brandMatchScore,
                lightingRealismScore,
                reflectionRealismScore,
                environmentalIntegrationScore,
                aestheticQualityScore,
              });
              scoredAttempts.push(scoredAttempt);

              const productFail =
                exactProductOptions &&
                productMatchScore &&
                !isProductPreservationSafe(productMatchScore.overallScore);
              const photographyFail =
                slotPhotographyOptions &&
                productMatchScore &&
                shouldRetryProductMatch(productMatchScore.overallScore);
              const brandFail =
                isCampaignMode &&
                brandMatchOptions &&
                brandMatchScore &&
                shouldRetryBrandMatch(brandMatchScore.brandScore);
              const lightingFail =
                useLightingRealismScoring &&
                lightingRealismScore &&
                shouldRetryLightingRealism(lightingRealismScore.overallScore);
              const reflectionFail =
                useReflectionRealismScoring &&
                reflectionRealismScore &&
                shouldRetryReflectionRealism(
                  reflectionRealismScore.overallScore,
                );
              const environmentalFail =
                useEnvironmentalIntegrationScoring &&
                environmentalIntegrationScore &&
                shouldRetryEnvironmentalIntegration(
                  environmentalIntegrationScore.overallScore,
                );
              const aestheticFail =
                useAestheticQualityScoring &&
                aestheticQualityScore &&
                shouldRetryAestheticQuality(aestheticQualityScore.overallScore);

              if (
                (!productFail &&
                  !photographyFail &&
                  !brandFail &&
                  !lightingFail &&
                  !reflectionFail &&
                  !environmentalFail &&
                  !aestheticFail) ||
                attempt >= MAX_FIDELITY_RETRIES
              ) {
                break;
              }

              const qualityOnlyFail =
                !productFail &&
                !photographyFail &&
                !brandFail &&
                (lightingFail ||
                  reflectionFail ||
                  environmentalFail ||
                  aestheticFail);

              if (qualityOnlyFail) {
                const qualityFailCount = [
                  lightingFail,
                  reflectionFail,
                  environmentalFail,
                  aestheticFail,
                ].filter(Boolean).length;

                if (qualityFailCount === 1 && environmentalFail) {
                  currentPrompt = buildEnvironmentalIntegrationRetryPrompt(
                    slot.prompt,
                    environmentalIntegrationScore?.issues,
                  );
                } else if (qualityFailCount === 1 && aestheticFail) {
                  currentPrompt = buildAestheticQualityRetryPrompt(
                    slot.prompt,
                    aestheticQualityScore?.issues,
                  );
                } else if (qualityFailCount === 1 && lightingFail) {
                  currentPrompt = buildCombinedCampaignRealismRetryPrompt(
                    slot.prompt,
                    { lightingIssues: lightingRealismScore?.issues },
                  );
                } else if (qualityFailCount === 1 && reflectionFail) {
                  currentPrompt = buildCombinedCampaignRealismRetryPrompt(
                    slot.prompt,
                    { reflectionIssues: reflectionRealismScore?.issues },
                  );
                } else {
                  currentPrompt = buildCombinedCampaignRealismRetryPrompt(
                    slot.prompt,
                    {
                      lightingIssues: lightingFail
                        ? lightingRealismScore?.issues
                        : undefined,
                      reflectionIssues: reflectionFail
                        ? reflectionRealismScore?.issues
                        : undefined,
                      environmentalIssues: environmentalFail
                        ? environmentalIntegrationScore?.issues
                        : undefined,
                      aestheticIssues: aestheticFail
                        ? aestheticQualityScore?.issues
                        : undefined,
                    },
                  );
                }
              } else {
                currentPrompt = buildCombinedFidelityRetryPrompt(slot.prompt, {
                  productIssues:
                    productFail || photographyFail
                      ? productMatchScore?.issues
                      : undefined,
                  brandIssues: brandFail ? brandMatchScore?.issues : undefined,
                  preserveFeatures:
                    exactProductOptions?.preserveFeatures ??
                    slotPhotographyOptions?.preserveFeatures,
                  productRetryMode: slotPhotographyOptions
                    ? "photography"
                    : "preservation",
                });
              }
            }

            const bestAttempt = selectBestScoredAttempt(scoredAttempts);

            if (!bestAttempt) {
              const parsed = parseProviderError(
                slot.provider,
                lastFailedMessage,
              );
              const failedImage = createProviderFailedJobImage(
                slot.provider,
                slot.prompt,
                slot.index + 1,
                parsed,
              );
              resultsByIndex.set(slot.index, failedImage);
              setGalleryError(parsed.userMessage);
            } else {
              const finalImage = buildFinalScoredImage(
                bestAttempt,
                scoredAttempts,
              );
              resultsByIndex.set(slot.index, finalImage);
              generatedRealCount += 1;
              void measureDisplayImageSize(finalImage.src).then((dimensions) => {
                console.log("[gallery] displayed image", {
                  id: finalImage.id,
                  provider: finalImage.provider,
                  index: slot.index,
                  width: dimensions?.width ?? null,
                  height: dimensions?.height ?? null,
                  stage: "api-response-retry",
                });
              });
            }

            setGeneratedImages(buildImages());
            continue;
          }

          if (useScoring) {
            const data = await fetchGeneratedImage(slot.prompt);
            const result = data.results?.[0];

            if (!result || !isDisplayableImageSrc(result.src)) {
              const parsed = resolveCaughtProviderError(
                slot.provider,
                typeof data.error === "string" && data.error.trim()
                  ? new Error(data.error)
                  : new Error(
                      "Image generation completed but no image was returned.",
                    ),
              );
              resultsByIndex.set(
                slot.index,
                createProviderFailedJobImage(
                  slot.provider,
                  slot.prompt,
                  slot.index + 1,
                  parsed,
                ),
              );
              setGalleryError(parsed.userMessage);
            } else {
              const jobImage = jobImageFromResult({
                ...result,
                prompt: slot.prompt,
              });
              void measureDisplayImageSize(jobImage.src).then((dimensions) => {
                console.log("[gallery] displayed image", {
                  id: jobImage.id,
                  provider: jobImage.provider,
                  index: slot.index,
                  width: dimensions?.width ?? null,
                  height: dimensions?.height ?? null,
                  stage: "api-response-scored",
                });
              });

              let productMatchScore: ProductMatchScore | undefined;
              let brandMatchScore: BrandMatchScore | undefined;

              if (exactProductOptions || slotPhotographyOptions) {
                try {
                  productMatchScore = await scoreProductMatch({
                    sourceImage:
                      exactProductOptions?.primarySourceImage ??
                      slotPhotographyOptions!.primarySourceImage,
                    generatedImageSrc: jobImage.src,
                    preserveFeatures:
                      exactProductOptions?.preserveFeatures ??
                      slotPhotographyOptions?.preserveFeatures,
                    openaiApiKey,
                    mode: slotPhotographyOptions ? "photography" : "preservation",
                    referenceImages: slotPhotographyOptions?.productImages,
                  });
                } catch (scoreError) {
                  console.log(
                    "[product match] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              if (brandMatchOptions) {
                try {
                  brandMatchScore = await scoreBrandMatch({
                    generatedImageSrc: jobImage.src,
                    referenceImageUrls: brandMatchOptions.referenceImageUrls,
                    visualDnaReferences: brandMatchOptions.visualDnaReferences,
                    openaiApiKey,
                  });
                } catch (scoreError) {
                  console.log(
                    "[brand match] scoring failed",
                    ensureError(scoreError),
                  );
                }
              }

              const scoredAttempt = buildScoredAttempt({
                attemptNumber: 1,
                src: jobImage.src,
                prompt: slot.prompt,
                productMatchScore,
                brandMatchScore,
              });

              resultsByIndex.set(
                slot.index,
                buildFinalScoredImage(scoredAttempt, [scoredAttempt]),
              );
              generatedRealCount += 1;
            }

            setGeneratedImages(buildImages());
            continue;
          }

          const response = await fetch("/api/generate-images", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompts: [slot.prompt],
              aspectRatio,
              outputQuality,
              provider: slot.provider,
              apiKey: config.apiKey.trim() || undefined,
              modelName: config.modelName,
            }),
          });

          const data = (await response.json()) as GenerationErrorResponse & {
            results?: Array<{
              id: string;
              provider: ProviderName;
              prompt: string;
              src: string;
              createdAt: number;
            }>;
          };

          console.log("[gallery] API response received", {
            provider: slot.provider,
            index: slot.index,
            ok: response.ok,
            status: response.status,
            resultCount: data.results?.length ?? 0,
            error: data.error,
            code: data.code,
          });

          throwIfProviderGenerationResponseNotOk(slot.provider, response, data);

          const result = data.results?.[0];
          console.log(
            "[gallery] extracted src",
            summarizeImageSrc(result?.src),
          );

          if (!result || !isDisplayableImageSrc(result.src)) {
            const parsed = resolveCaughtProviderError(
              slot.provider,
              typeof data.error === "string" && data.error.trim()
                ? new Error(data.error)
                : new Error(
                    "Image generation completed but no image was returned.",
                  ),
            );
            const failedImage = createProviderFailedJobImage(
              slot.provider,
              slot.prompt,
              slot.index + 1,
              parsed,
            );
            resultsByIndex.set(slot.index, failedImage);
            setGalleryError(parsed.userMessage);
            console.error("[gallery] saved generation object without src", {
              provider: slot.provider,
              index: slot.index,
              error: data.error,
              message: parsed.userMessage,
            });
          } else {
            const jobImage = jobImageFromResult(result);
            resultsByIndex.set(slot.index, jobImage);
            generatedRealCount += 1;
            void measureDisplayImageSize(jobImage.src).then((dimensions) => {
              console.log("[gallery] displayed image", {
                id: jobImage.id,
                provider: jobImage.provider,
                index: slot.index,
                width: dimensions?.width ?? null,
                height: dimensions?.height ?? null,
                stage: "api-response",
              });
            });
            console.log("[gallery] saved generation object", {
              id: jobImage.id,
              provider: jobImage.provider,
              createdAt: jobImage.createdAt,
              src: summarizeImageSrc(jobImage.src),
            });
          }

          setGeneratedImages(buildImages());
        } catch (error) {
          const parsed = recordProviderFailure(slot.provider, error);
          logGalleryGenerationError(slot, error);
          const failedImage = createProviderFailedJobImage(
            slot.provider,
            slot.prompt,
            slot.index + 1,
            parsed,
          );
          resultsByIndex.set(slot.index, failedImage);
          setGalleryError(parsed.userMessage);
          setGeneratedImages(buildImages());
        }
      }
    } finally {
      setGalleryLoading(false);
    }

    const images = buildImages();
    const failedCount = images.filter(
      (image) => !isDisplayableImageSrc(image.src),
    ).length;

    if (generatedRealCount > 0) {
      const notices: string[] = [
        `Generated ${generatedRealCount} real image${generatedRealCount !== 1 ? "s" : ""}.`,
      ];

      if (failedCount > 0) {
        notices.push(
          `${failedCount} slot${failedCount !== 1 ? "s" : ""} did not return an image.`,
        );
      }

      const averageProduct = averageProductMatchScore(images);
      if (averageProduct !== null) {
        notices.push(`Average product match: ${averageProduct}%.`);
      }

      const averageBrand = averageBrandMatchScore(images);
      if (averageBrand !== null) {
        notices.push(`Average brand match: ${averageBrand}%.`);
      }

      const averageFinal = averageFinalScore(images);
      if (averageFinal !== null) {
        notices.push(`Average final score: ${averageFinal}%.`);
      }

      setGalleryNotice(notices.join(" "));
    } else if (failedCount > 0) {
      const firstFailure = images.find(
        (image) => !isDisplayableImageSrc(image.src),
      );
      setGalleryError(
        firstFailure?.error ??
          "Image generation completed but no image was returned.",
      );
    }

    return images;
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!mounted || !activeWorkspace || !activeProduct || !visualDnaValid) {
      return;
    }

    if (!generationReadiness.ready) {
      setGalleryError(
        generationReadiness.message ??
          "Image provider is not configured for generation.",
      );
      setGalleryNotice(null);
      return;
    }

    beginGeneration();
    setProviderQuotaStatus({});
    setGeneratedImages([]);
    setGalleryError(null);
    setGalleryNotice(null);
    setGenerationPhase("prompts");

    let images: JobImage[] = [];
    let pendingJob = createPendingGenerationJob({
      workspace: activeWorkspace.name,
      product: activeProduct.name,
      productNames: [activeProduct.name],
      creativeType: form.creativeType,
      preset: activePresetName,
      notes: form.notes,
      quality: form.outputQuality,
      aspectRatio: form.aspectRatio,
      outputCount: form.outputCount,
      generationMode: form.generationMode,
      provider: form.model,
    });
    commitGenerationHistory(pendingJob);

    try {
      const product = {
        name: activeProduct.name,
        productDescription: activeProduct.productDescription,
        materials: activeProduct.materials,
        visualDetails: activeProduct.visualDetails,
        themes: activeProduct.themes,
        avoidKeywords: activeProduct.avoidKeywords,
        productVisualDna: activeProduct.productVisualDna,
        productMemory: activeProduct.productMemory,
        productImages: activeProduct.productImages,
      };

      const prompts = generatePrompts({
        workspace: {
          name: activeWorkspace.name,
          websiteUrl: activeWorkspace.websiteUrl,
          brandDescription: activeWorkspace.brandDescription,
          aestheticKeywords: activeWorkspace.aestheticKeywords,
          avoidKeywords: activeWorkspace.avoidKeywords,
          materials: activeWorkspace.materials,
        },
        product,
        productFidelity: form.productFidelity,
        visualDnaReferences: activeWorkspace.visualDnaReferences,
        creativeType: form.creativeType,
        visualDirection: form.visualDirection,
        outputQuality: form.outputQuality,
        aspectRatio: form.aspectRatio,
        outputCount: form.outputCount,
        generationMode: form.generationMode,
        notes: form.notes,
      });

      setGeneratedPrompts(prompts);
      setGenerationPhase("images");

      let exactProductOptions:
        | {
            cutoutPath: string;
            primarySourceImage: ProductImage;
            preserveFeatures?: string[];
          }
        | undefined;
      let productPhotographyOptions:
        | {
            productImages: ProductImage[];
            primarySourceImage: ProductImage;
            preserveFeatures?: string[];
          }
        | undefined;
      let brandMatchOptions:
        | {
            referenceImageUrls: string[];
            visualDnaReferences: VisualDnaReference[];
          }
        | undefined;
      const isCampaignMode = isCampaignCreativeType(form.creativeType);

      if (activeWorkspace.visualDnaReferences.length > 0) {
        try {
          setGalleryNotice("Preparing brand reference images for scoring…");
          const brandContext = await prepareBrandMatchContext(
            activeWorkspace.visualDnaReferences,
          );
          brandMatchOptions = {
            referenceImageUrls: brandContext.referenceImageUrls,
            visualDnaReferences: activeWorkspace.visualDnaReferences,
          };
        } catch (error) {
          console.log(
            "[brand match] context preparation failed",
            ensureError(error),
          );
        }
      }

      if (isPreservationMode(form.productFidelity)) {
        logExactProductDebug(product, activeProduct);

        const validationError = validateExactProductRequirements({
          productUrl: activeProduct.productUrl,
          productImages: activeProduct.productImages,
          productMemory: activeProduct.productMemory,
          productVisualDna: activeProduct.productVisualDna,
        });

        if (validationError) {
          console.log(validationError);
          setGalleryError(
            validationError === "Missing productImages"
              ? `Product Preservation mode: ${PRODUCT_IMAGES_MISSING_WARNING}`
              : `Product Preservation mode: ${validationError}. Analyze the product or upload images first.`,
          );
          commitGenerationHistory({ ...pendingJob, status: "failed" });
          return;
        }

        try {
          setGalleryNotice("Preparing product preservation asset…");
          const exactProductAsset = await prepareExactProductAsset({
            productUrl: activeProduct.productUrl,
            productId: activeProduct.id,
            productImages: activeProduct.productImages,
            productVisualDna: activeProduct.productVisualDna,
            exactProductAsset: activeProduct.exactProductAsset,
          });

          exactProductOptions = {
            cutoutPath: exactProductAsset.cutoutPath,
            primarySourceImage:
              getPrimaryProductImage(activeProduct.productImages) ??
              activeProduct.productImages[0],
            preserveFeatures: activeProduct.productMemory.preserveFeatures,
          };

          setWorkspaces((prev) =>
            prev.map((w) =>
              w.id === activeWorkspace.id
                ? {
                    ...w,
                    products: w.products.map((p) =>
                      p.id === activeProduct.id
                        ? { ...p, exactProductAsset }
                        : p,
                    ),
                  }
                : w,
            ),
          );
          setGalleryNotice(
            "Product Preservation: generating scene only, then compositing the unchanged product.",
          );
        } catch (error) {
          setGalleryError(ensureError(error).message);
          commitGenerationHistory({ ...pendingJob, status: "failed" });
          return;
        }
      }

      if (isPhotographyMode(form.productFidelity)) {
        const validationError = validatePhotographyRequirements({
          productImages: activeProduct.productImages,
          productMemory: activeProduct.productMemory,
          productVisualDna: activeProduct.productVisualDna,
        });

        if (validationError) {
          setGalleryError(
            validationError === "Missing productImages"
              ? `Product Photography mode: ${PRODUCT_IMAGES_MISSING_WARNING}`
              : `Product Photography mode: ${validationError}. Analyze the product or upload images first.`,
          );
          commitGenerationHistory({ ...pendingJob, status: "failed" });
          return;
        }

        const referenceWarning = photographyReferenceWarning(
          getSourceOfTruthImages(activeProduct.productImages).length,
        );

        productPhotographyOptions = {
          productImages: activeProduct.productImages,
          primarySourceImage:
            getPrimaryProductImage(activeProduct.productImages) ??
            activeProduct.productImages[0],
          preserveFeatures: activeProduct.productMemory.preserveFeatures,
        };

        setGalleryNotice(
          referenceWarning ??
            "Product Photography: generating real photographs with reference images (no compositing).",
        );
      }

      try {
        images = await generateJobImages(
          prompts,
          form.model,
          form.aspectRatio,
          form.outputQuality,
          exactProductOptions,
          productPhotographyOptions,
          brandMatchOptions,
          isCampaignMode,
        );
        setGeneratedImages(images);
      } catch (error) {
        logGalleryGenerationError({ provider: form.model, index: -1 }, error);
        const assignments = assignPromptsToProviders(prompts, form.model);
        let bannerMessage = "Image generation failed.";
        images = assignments.map((assignment, index) => {
          const parsed = recordProviderFailure(assignment.provider, error);
          if (index === 0) bannerMessage = parsed.userMessage;
          return createProviderFailedJobImage(
            assignment.provider,
            assignment.prompt,
            index + 1,
            parsed,
          );
        });
        setGalleryError(bannerMessage);
        setGeneratedImages(images);
      }

      commitGenerationHistory({
        ...pendingJob,
        status: "complete",
        prompts,
        images,
        outputCount: form.outputCount,
        averageScores: computeJobAverageScores(images),
        resultsSummary: buildLegacyResultsSummary({
          generationType: generationModeLabel(form.generationMode),
          outputCount: prompts.length,
          productName: activeProduct.name,
        }),
      });
    } catch (error) {
      console.error("[generate] failed", ensureError(error));
      setGalleryError(ensureError(error).message);
      commitGenerationHistory({ ...pendingJob, status: "failed" });
    } finally {
      console.log("[generate] finished");
      resetGenerationLock("complete");
    }
  }

  async function handleCampaignGenerate(e?: React.FormEvent) {
    e?.preventDefault();
    if (!mounted || !activeWorkspace) return;

    if (campaignProductGroups.length === 0) {
      setGalleryError("Add product images before generating.");
      return;
    }

    if (!generationReadiness.ready) {
      setGalleryError(
        generationReadiness.message ??
          "Image provider is not configured for generation.",
      );
      return;
    }

    beginGeneration();
    setProviderQuotaStatus({});
    setGeneratedImages([]);
    setGalleryError(null);
    setGalleryNotice(null);
    setGenerationPhase("prompts");
    setCampaignPipeline(
      setCampaignPipelineStep(
        createCampaignPipelineSteps(),
        "analyzing-products",
        "active",
      ),
    );

    let referenceDna: ReferenceDna | null = null;
    let referenceBrand: CampaignReferenceBrand | null = campaignReferenceBrand;
    let resolvedCampaignType = resolveEffectiveCampaignType(
      campaignProductGroups,
      campaignSettings,
    );
    let prompts: string[] = [];
    let images: JobImage[] = [];

    const campaignProductLabel =
      campaignProductGroups.length === 1
        ? campaignProductGroups[0]!.label
        : `${campaignProductGroups.length} products`;

    let pendingJob = createPendingGenerationJob({
      workspace: activeWorkspace.name,
      product: campaignProductLabel,
      productNames: campaignProductGroups.map((group) => group.label),
      creativeType: "brand-campaign",
      preset: activePresetName,
      notes: campaignSettings.notes,
      quality: campaignSettings.outputQuality,
      aspectRatio: campaignSettings.aspectRatio,
      outputCount: normalizeOutputCount(
        campaignSettings.outputsPerProduct * campaignProductGroups.length,
      ),
      generationMode: "campaign",
      provider: resolvedCampaignModel,
      campaignType: campaignTypeLabel(resolvedCampaignType),
      sceneBehavior: sceneBehaviorLabel(campaignSettings.sceneBehavior),
      referenceStrength: referenceStrengthLabel(
        campaignSettings.referenceStrength,
      ),
    });
    commitGenerationHistory(pendingJob);

    try {
      setCampaignPipeline((previous) =>
        setCampaignPipelineStep(
          previous ?? createCampaignPipelineSteps(),
          "analyzing-products",
          "complete",
        ),
      );

      if (campaignCreativeReferences.length > 0) {
        setCampaignPipeline((previous) =>
          setCampaignPipelineStep(
            previous ?? createCampaignPipelineSteps(),
            "understanding-references",
            "active",
          ),
        );
        setGalleryNotice("Analyzing creative references…");
        try {
          const openaiApiKey =
            providerSettings.openai.apiKey.trim() || undefined;
          const analysisResponse = await fetch(
            "/api/analyze-creative-references",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                creativeReferences: campaignCreativeReferences,
                openaiApiKey,
              }),
            },
          );
          const analysisData = (await analysisResponse.json()) as {
            referenceDna?: ReferenceDna;
            error?: string;
          };
          if (!analysisResponse.ok) {
            throw new Error(
              analysisData.error ?? "Creative reference analysis failed.",
            );
          }
          referenceDna = analysisData.referenceDna
            ? normalizeReferenceDna(analysisData.referenceDna)
            : null;
          if (referenceDna) {
            setCampaignReferenceDna(referenceDna);
          }
        } catch (error) {
          console.error("[campaign] reference DNA analysis failed", error);
          setGalleryNotice(
            "Reference analysis unavailable — continuing with reference images only.",
          );
        } finally {
          setCampaignPipeline((previous) =>
            setCampaignPipelineStep(
              previous ?? createCampaignPipelineSteps(),
              "understanding-references",
              "complete",
            ),
          );
        }
      } else {
        setCampaignReferenceDna(EMPTY_REFERENCE_DNA);
        setCampaignProductScaleMatches([]);
        setCampaignPipeline((previous) =>
          setCampaignPipelineStep(
            previous ?? createCampaignPipelineSteps(),
            "understanding-references",
            "complete",
          ),
        );
      }

      setCampaignPipeline((previous) =>
        setCampaignPipelineStep(
          previous ?? createCampaignPipelineSteps(),
          "building-scenes",
          "active",
        ),
      );

      if (!referenceBrand && campaignReferenceBrandUrl.trim()) {
        setGalleryNotice("Analyzing reference brand…");
        try {
          const brandName =
            brandNameFromUrl(campaignReferenceBrandUrl) ||
            campaignReferenceBrandUrl.trim();
          const result = await importReferenceBrand(
            campaignReferenceBrandUrl,
            brandName,
            providerSettings.openai.apiKey.trim() || undefined,
            providerSettings.gemini.apiKey.trim() || undefined,
          );
          referenceBrand = result.referenceBrand;
          setCampaignReferenceBrand(referenceBrand);
          setCampaignCreativeReferences((previous) =>
            mergeBrandImportCreativeReferences(previous, result.referenceImages),
          );
          if (result.referenceDna) {
            referenceDna = normalizeReferenceDna(result.referenceDna);
            setCampaignReferenceDna(referenceDna);
          }
        } catch (error) {
          console.error("[campaign] reference brand import failed", error);
          setGalleryNotice(
            "Reference brand import failed — continuing without reference brand.",
          );
        }
      }

      const campaignPromptStrategy =
        resolveCampaignPromptStrategy(campaignSettings);

      const styleMergePrompt = buildCampaignStyleMergePrompt({
        workspaceName: activeWorkspace.name,
        workspaceReferences: activeWorkspace.visualDnaReferences,
        referenceBrand,
        styleMergeInfluence: campaignSettings.styleMergeInfluence,
        omitComposition:
          campaignPromptStrategy.influenceWeights.composition < 35,
      });

      const hasCreativeRefs = campaignCreativeReferences.length > 0;
      const promptProductImageCount = (productImages: ProductImage[]) =>
        hasCreativeRefs
          ? Math.min(
              2,
              getSourceOfTruthImages(productImages).length ||
                productImages.length,
            )
          : productImages.length;

      const slots = generateCampaignPrompts({
        campaignType: resolvedCampaignType,
        productGroups: campaignProductGroups,
        settings: campaignSettings,
        referenceDna,
        creativeReferenceCount: campaignCreativeReferences.length,
        styleMergePrompt,
        productImageCount:
          campaignProductGroups.length > 1
            ? undefined
            : promptProductImageCount(campaignProductGroups[0]?.images ?? []),
      });

      prompts = slots.map((slot) => slot.prompt);
      console.log("[campaign] prompts built", {
        campaignType: resolvedCampaignType,
        productCount: campaignProductGroups.length,
        outputsPerProduct: campaignSettings.outputsPerProduct,
        promptCount: prompts.length,
        promptsByProduct: campaignProductGroups.map((group) => ({
          label: group.label,
          count: slots.filter((slot) => slot.groupId === group.id).length,
        })),
      });
      setGeneratedPrompts(prompts);
      setGenerationPhase("images");
      setCampaignPipeline((previous) => {
        const base = setCampaignPipelineStep(
          previous ?? createCampaignPipelineSteps(),
          "building-scenes",
          "complete",
        );
        return setCampaignPipelineStep(base, "rendering-images", "active");
      });

      const slotProductImagesByIndex = new Map<number, ProductImage[]>();
      const slotPreserveFeaturesByIndex = new Map<number, string[]>();
      const slotProductSurfaceDnaByIndex = new Map<number, ProductSurfaceDna>();
      const slotProductGroupByIndex = new Map<
        number,
        Pick<ProductGroup, "label" | "productVisualDna">
      >();
      slots.forEach((slot, index) => {
        const group = campaignProductGroups.find(
          (item) => item.id === slot.groupId,
        );
        slotProductImagesByIndex.set(index, slot.productImages);
        slotPreserveFeaturesByIndex.set(index, slot.preserveFeatures);
        slotProductGroupByIndex.set(index, {
          label: slot.groupLabel,
          productVisualDna: group?.productVisualDna ?? EMPTY_PRODUCT_VISUAL_DNA,
        });
        if (group?.productVisualDna?.surfaceDna) {
          slotProductSurfaceDnaByIndex.set(
            index,
            group.productVisualDna.surfaceDna,
          );
        }
      });

      const campaignOptions = {
        slotProductImagesByIndex,
        slotPreserveFeaturesByIndex,
        slotProductSurfaceDnaByIndex,
        slotProductGroupByIndex,
        creativeReferences: campaignCreativeReferences,
        referenceLightingDna: referenceDna?.lightingDna ?? null,
        referenceReflectionDna: referenceDna?.reflectionDna ?? null,
        referenceCameraDna: referenceDna?.cameraDna ?? null,
        referenceProductOccupancy: referenceDna?.referenceProductOccupancy ?? 0,
        sceneBehavior: campaignSettings.sceneBehavior,
        promptStrategy: resolveCampaignPromptStrategy(campaignSettings),
        referenceStyling: referenceDna?.styling ?? "",
        referenceColorPalette: referenceDna?.colorPalette ?? "",
      };

      const firstGroup = campaignProductGroups[0];
      if (!firstGroup) {
        throw new Error("No product groups available for campaign generation.");
      }

      const productPhotographyOptions =
        campaignProductGroups.length === 1
          ? {
              productImages: firstGroup.images,
              primarySourceImage:
                getPrimaryProductImage(firstGroup.images) ?? firstGroup.images[0],
              preserveFeatures: firstGroup.productMemory.preserveFeatures,
            }
          : undefined;

      setGalleryNotice(
        resolvedCampaignType === "collection-campaign"
          ? "Collection Campaign: generating one styled image per product."
          : campaignProductGroups.length > 1
            ? "Product Campaign: generating multiple scenes for each detected product."
            : "Product Campaign: generating multiple scenes of the same product.",
      );

      try {
        images = await generateJobImages(
          prompts,
          resolvedCampaignModel,
          campaignSettings.aspectRatio,
          campaignSettings.outputQuality,
          undefined,
          productPhotographyOptions,
          undefined,
          false,
          campaignOptions,
        );
        setGeneratedImages(images);

        setCampaignPipeline((previous) => {
          const base = setCampaignPipelineStep(
            previous ?? createCampaignPipelineSteps(),
            "rendering-images",
            "complete",
          );
          return setCampaignPipelineStep(base, "evaluating-results", "active");
        });

        if (
          developerModeEnabled &&
          referenceDna?.referenceProductOccupancy &&
          referenceDna.referenceProductOccupancy > 0
        ) {
          const openaiApiKey =
            providerSettings.openai.apiKey.trim() || undefined;
          const scaleMatches: ProductScaleMatchResult[] = [];

          for (const image of images.slice(0, 3)) {
            if (!image.src?.startsWith("data:image/")) continue;
            try {
              const scaleResponse = await fetch("/api/measure-product-scale", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  imageDataUrl: image.src,
                  openaiApiKey,
                }),
              });
              const scaleData = (await scaleResponse.json()) as {
                measurement?: { productOccupancyPercent: number };
                error?: string;
              };
              if (!scaleResponse.ok || !scaleData.measurement) continue;

              scaleMatches.push(
                buildProductScaleMatchResult({
                  imageId: image.id,
                  referenceOccupancy: referenceDna.referenceProductOccupancy,
                  generatedOccupancy:
                    scaleData.measurement.productOccupancyPercent,
                }),
              );
            } catch (scaleError) {
              console.error(
                "[campaign] product scale measurement failed",
                scaleError,
              );
            }
          }

          setCampaignProductScaleMatches(scaleMatches);
        }

        setCampaignPipeline((previous) =>
          completeCampaignPipeline(previous ?? createCampaignPipelineSteps()),
        );
      } catch (error) {
        logGalleryGenerationError(
          { provider: resolvedCampaignModel, index: -1 },
          error,
        );
        const assignments = assignPromptsToProviders(
          prompts,
          resolvedCampaignModel,
        );
        let bannerMessage = "Image generation failed.";
        images = assignments.map((assignment, index) => {
          const parsed = recordProviderFailure(assignment.provider, error);
          if (index === 0) bannerMessage = parsed.userMessage;
          return createProviderFailedJobImage(
            assignment.provider,
            assignment.prompt,
            index + 1,
            parsed,
          );
        });
        setGalleryError(bannerMessage);
        setGeneratedImages(images);
        setCampaignPipeline((previous) =>
          previous ? completeCampaignPipeline(previous) : null,
        );
      }

      const productLabel = campaignProductLabel;

      commitGenerationHistory({
        ...pendingJob,
        status: "complete",
        product: productLabel,
        productNames: campaignProductGroups.map((group) => group.label),
        prompts,
        images,
        outputCount: normalizeOutputCount(prompts.length),
        provider: resolvedCampaignModel,
        campaignType: campaignTypeLabel(resolvedCampaignType),
        sceneBehavior: sceneBehaviorLabel(campaignSettings.sceneBehavior),
        referenceStrength: referenceStrengthLabel(
          campaignSettings.referenceStrength,
        ),
        averageScores: computeJobAverageScores(images),
        resultsSummary: buildCampaignResultsSummary({
          campaignType: resolvedCampaignType,
          settings: campaignSettings,
          outputCount: prompts.length,
          productName: productLabel,
          referenceCount: campaignCreativeReferences.length,
          referenceDna: referenceDna,
          referenceBrandName: referenceBrand?.brandName ?? null,
        }),
      });
    } catch (error) {
      console.error("[generate] failed", ensureError(error));
      setGalleryError(ensureError(error).message);
      commitGenerationHistory({ ...pendingJob, status: "failed" });
      setCampaignPipeline((previous) =>
        previous ? completeCampaignPipeline(previous) : null,
      );
    } finally {
      console.log("[generate] finished");
      resetGenerationLock("complete");
      window.setTimeout(() => setCampaignPipeline(null), 1500);
    }
  }

  function toggleImageFavorite(imageId: string) {
    if (!activeJobId) return;
    const jobs = toggleJobImageFavorite(activeJobId, imageId);
    setGenerationJobs(jobs);
    setGeneratedImages(
      jobs.find((job) => job.id === activeJobId)?.images ?? [],
    );
  }

  function openGenerationJob(job: GenerationJob) {
    setGeneratedPrompts(job.prompts);
    setGeneratedImages(job.images);
    setGalleryError(null);
    setGalleryNotice(null);
    setGalleryLoading(false);
    setActiveJobId(job.id);
    requestAnimationFrame(() => {
      promptsPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  const activeJob = useMemo(
    () => generationJobs.find((job) => job.id === activeJobId) ?? null,
    [generationJobs, activeJobId],
  );

  const activeResultsSummary = useMemo(() => {
    if (activeJob?.resultsSummary) return activeJob.resultsSummary;
    if (!activeJob) return null;
    return buildLegacyResultsSummary({
      generationType:
        activeJob.generationMode === "campaign"
          ? "Campaign"
          : generationModeLabel(activeJob.generationMode),
      outputCount: activeJob.outputCount,
      productName: activeJob.product,
    });
  }, [activeJob]);

  const qualityHelper =
    form.outputQuality === "2k"
      ? "Faster generation for web and social."
      : "Maximum detail for products and print.";

  return (
    <div className="min-h-full bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-header-border bg-[rgba(5,5,5,0.9)] backdrop-blur-[20px]">
        <div className="mx-auto flex h-16 max-w-[760px] items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <OrbiMark />
            <div>
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                ORBI
              </span>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                Creative Operating System
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openSettingsModal}
              className="text-[14px] font-medium text-secondary transition-colors hover:text-foreground"
            >
              Provider Settings
            </button>
            <span className="hidden text-[13px] text-muted sm:inline">
              {mounted
                ? `${workspaces.length} workspace${workspaces.length !== 1 ? "s" : ""}`
                : "\u00A0"}
            </span>
            <div className="h-7 w-7 rounded-full bg-gradient-to-br from-surface to-hover ring-1 ring-border" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-6 pb-24 pt-14">
        {/* Hero */}
        <div className="mb-16 text-center">
          <h1 className="text-[clamp(3.5rem,6vw,4.5rem)] font-bold leading-[1.05] tracking-[-0.04em] text-foreground">
            ORBI IMAGE GENERATOR
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-[clamp(1.5rem,3vw,2rem)] font-medium leading-[1.2] tracking-[-0.02em] text-secondary">
            Images built around your brand.
          </p>
          <p className="mx-auto mt-4 max-w-md text-[18px] leading-relaxed tracking-[-0.01em] text-muted">
            Create marketing images and brand creatives in batch.
          </p>
        </div>

        {activeWorkspace && (
          <GenerationPresetsPanel
            workspace={activeWorkspace}
            activePresetId={activePresetId}
            onApply={applyPreset}
            onSaveCurrent={openSavePresetModal}
            onEdit={openEditPresetModal}
            onDelete={deletePreset}
          />
        )}

        {/* Generation Form Card */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleCampaignGenerate();
          }}
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-card"
        >
          <ActiveWorkspaceBar
            workspaceId={form.workspaceId}
            workspaceName={activeWorkspace?.name ?? ""}
            workspaceDomain={activeWorkspace?.websiteUrl}
            workspaces={workspaces}
            mounted={mounted}
            onWorkspaceChange={handleWorkspaceChange}
            onCreate={() => openWorkspaceModal()}
            onEdit={
              activeWorkspace
                ? () => openWorkspaceModal(activeWorkspace.id)
                : undefined
            }
            formatDomain={formatPublicUrl}
          />

          <FormSection
            step="01"
            title="Products"
            description="Drop product photos — multiple angles of one product, or several different products."
          >
            <CampaignProductsSection
              sessionId={campaignSessionId}
              productImages={campaignProductImages}
              productGroups={campaignProductGroups}
              productUrl={campaignProductUrl}
              importedProductUrls={campaignImportedProductUrls}
              productDetection={campaignSettings.productDetection}
              campaignTypeOverride={campaignSettings.campaignTypeOverride}
              openAiApiKey={providerSettings.openai.apiKey.trim() || undefined}
              geminiApiKey={providerSettings.gemini.apiKey.trim() || undefined}
              onProductImagesChange={setCampaignProductImages}
              onProductGroupsChange={setCampaignProductGroups}
              onImportedProductUrlsChange={setCampaignImportedProductUrls}
              onCampaignTypeOverrideChange={handleCampaignTypeOverrideChange}
              onProductUrlChange={setCampaignProductUrl}
              onClearProducts={clearCampaignProducts}
            />
          </FormSection>

          <FormSection
            step="02"
            title="Creative References"
            description="Campaign images, reference brands, and style merge — define how products should be photographed."
          >
            <CampaignCreativeReferencesSection
              sessionId={campaignSessionId}
              workspaceName={activeWorkspace?.name ?? "Workspace"}
              creativeReferences={campaignCreativeReferences}
              onCreativeReferencesChange={setCampaignCreativeReferences}
              referenceBrandUrl={campaignReferenceBrandUrl}
              onReferenceBrandUrlChange={setCampaignReferenceBrandUrl}
              referenceBrand={campaignReferenceBrand}
              onReferenceBrandChange={setCampaignReferenceBrand}
              onReferenceBrandRemove={handleReferenceBrandRemove}
              onReferenceDnaChange={setCampaignReferenceDna}
              styleMergeInfluence={campaignSettings.styleMergeInfluence}
              onStyleMergeInfluenceChange={(styleMergeInfluence) =>
                setCampaignSettings((previous) => ({
                  ...previous,
                  styleMergeInfluence,
                }))
              }
              openAiApiKey={providerSettings.openai.apiKey.trim() || undefined}
              geminiApiKey={providerSettings.gemini.apiKey.trim() || undefined}
            />
          </FormSection>

          <FormSection
            step="03"
            title="Generate"
            description="Configure outputs and create campaign images in your reference style."
          >
            <CampaignGenerateSection
              settings={campaignSettings}
              onSettingsChange={setCampaignSettings}
              productGroups={campaignProductGroups}
              creativeReferences={campaignCreativeReferences}
              referenceBrand={campaignReferenceBrand}
              referenceBrandUrl={campaignReferenceBrandUrl}
              providerSettings={providerSettings}
              openAiEnvConfigured={openAiEnvConfigured}
              developerModeEnabled={developerModeEnabled}
              generationReadinessReady={generationReadiness.ready}
              generationReadinessMessage={generationReadiness.message}
              isGenerating={isGenerating}
              onOpenSettings={openSettingsModal}
              onGenerate={() => void handleCampaignGenerate()}
              onProductDetectionChange={handleProductDetectionChange}
            />
            {developerModeEnabled && (
              <CampaignDeveloperPanel
                developerModeEnabled={developerModeEnabled}
                productGroups={campaignProductGroups}
                creativeReferences={campaignCreativeReferences}
                referenceDna={campaignReferenceDna}
                referenceBrand={campaignReferenceBrand}
                styleMergePrompt={buildCampaignStyleMergePrompt({
                  workspaceName: activeWorkspace?.name ?? "Workspace",
                  workspaceReferences: activeWorkspace?.visualDnaReferences ?? [],
                  referenceBrand: campaignReferenceBrand,
                  styleMergeInfluence: campaignSettings.styleMergeInfluence,
                  omitComposition:
                    resolveCampaignPromptStrategy(campaignSettings)
                      .influenceWeights.composition < 35,
                })}
                productScaleMatches={campaignProductScaleMatches}
                latestLightingRealismScore={latestLightingRealismScore}
                latestReflectionRealismScore={latestReflectionRealismScore}
                latestEnvironmentalIntegrationScore={
                  latestEnvironmentalIntegrationScore
                }
                latestAestheticQualityScore={latestAestheticQualityScore}
                settings={campaignSettings}
                effectiveCampaignType={effectiveCampaignType}
              />
            )}
          </FormSection>

          {developerModeEnabled && (
            <FormSection
              title="Developer Tools"
              description="Provider diagnostics and legacy workspace product inspection."
            >
              <div className="space-y-4">
                {productDiagnosticsInput && (
                  <ProductDiagnosticsPanel input={productDiagnosticsInput} />
                )}
                <ProviderHealthPanel
                  model={resolvedCampaignModel}
                  settings={providerSettings}
                  openAiEnvConfigured={openAiEnvConfigured}
                  quotaByProvider={providerQuotaStatus}
                  developerModeEnabled={developerModeEnabled}
                />
                <GeminiModelDebugPanel
                  model={resolvedCampaignModel}
                  settings={providerSettings}
                  developerModeEnabled={developerModeEnabled}
                />
                <GeminiQuickTestPanel
                  settings={providerSettings}
                  developerModeEnabled={developerModeEnabled}
                />
                <GeminiCapabilityPanel
                  model={resolvedCampaignModel}
                  settings={providerSettings}
                  developerModeEnabled={developerModeEnabled}
                />
              </div>
            </FormSection>
          )}
        </form>

        {(generatedPrompts.length > 0 ||
          galleryLoading ||
          isGenerating ||
          campaignPipeline ||
          generatedImages.length > 0 ||
          galleryError ||
          galleryNotice ||
          activeProviderQuota) && (
          <section className="mt-16">
            <SectionTitle
              step="04"
              title="Results"
              description="Generation summary and images from the current job."
            />
            <div className="space-y-6">
              {campaignPipeline && (
                <GenerationPipelinePanel embedded steps={campaignPipeline} />
              )}

              <GenerationSummaryPanel
                key={activeJobId ?? "current"}
                embedded
                panelRef={promptsPanelRef}
                prompts={generatedPrompts}
                summary={activeResultsSummary}
                developerModeEnabled={developerModeEnabled}
              />

              <ImageGalleryPanel
                embedded
                images={generatedImages}
                onToggleFavorite={toggleImageFavorite}
                isLoading={galleryLoading}
                progress={galleryProgress}
                error={galleryError}
                notice={galleryNotice}
                quotaError={activeProviderQuota}
                developerModeEnabled={developerModeEnabled}
              />
            </div>
          </section>
        )}

        <RecentGenerationsPanel
          jobs={generationJobs}
          activeJobId={activeJobId}
          isGenerating={isGenerating}
          onOpen={openGenerationJob}
        />

        {/* Workspace Cards Preview */}
        <div className="mt-16">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[13px] font-medium uppercase tracking-[0.15em] text-muted">
              Your Workspaces
            </h2>
            <button
              type="button"
              onClick={() => openWorkspaceModal()}
              className="inline-flex items-center rounded-xl border border-border bg-card px-4 py-2 text-[13px] font-semibold text-accent transition-colors hover:bg-hover"
            >
              + New Workspace
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => handleWorkspaceChange(ws.id)}
                className={`group rounded-2xl border bg-card p-6 text-left transition-all hover:bg-hover ${
                  form.workspaceId === ws.id
                    ? "border-accent/30 ring-2 ring-accent/10"
                    : "border-border"
                }`}
              >
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <h3 className="text-[18px] font-semibold tracking-[-0.02em]">
                      {ws.name}
                    </h3>
                    {mounted && ws.websiteUrl.trim() && (
                      <p className="mt-0.5 text-[13px] text-muted">
                        {formatPublicUrl(ws.websiteUrl)}
                      </p>
                    )}
                  </div>
                  <span className="rounded-full bg-accent-light px-2.5 py-0.5 text-[11px] font-medium text-accent">
                    {ws.products.length} product{ws.products.length !== 1 ? "s" : ""}
                  </span>
                </div>
                {ws.brandDescription && (
                  <p className="mb-4 text-[13px] leading-relaxed text-muted line-clamp-2">
                    {ws.brandDescription}
                  </p>
                )}
                {ws.aestheticKeywords && (
                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {ws.aestheticKeywords.split(",").slice(0, 4).map((kw) => (
                      <span
                        key={kw}
                        className="rounded-lg bg-accent-light px-2.5 py-1 text-[11px] font-medium text-accent"
                      >
                        {kw.trim()}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {ws.products.map((p) => (
                    <span
                      key={p.id}
                      className="rounded-lg bg-surface px-2.5 py-1 text-[12px] font-medium text-secondary"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              </button>
            ))}
            <button
              type="button"
              onClick={() => openWorkspaceModal()}
              className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center transition-all hover:border-accent/40 hover:bg-hover"
            >
              <span className="text-[32px] leading-none text-accent">+</span>
              <span className="mt-3 text-[15px] font-semibold text-foreground">
                Create Workspace
              </span>
              <span className="mt-1 text-[13px] text-muted">
                Add a new brand workspace
              </span>
            </button>
          </div>
        </div>
      </main>

      {/* Workspace Modal */}
      {modal.type === "workspace" && (
        <Modal
          title={modal.editingId ? "Edit Workspace" : "New Workspace"}
          subtitle={
            modal.editingId
              ? "Update brand details and workspace rules."
              : "A workspace represents a brand."
          }
          wide={Boolean(modal.editingId)}
          onClose={() => setModal({ type: "closed" })}
        >
          <div className="space-y-6">
            <div className="space-y-4">
              <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-muted">
                Brand Details
              </p>
              <div>
                <FieldLabel>Name</FieldLabel>
                <TextInput
                  value={workspaceDraft.name}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, name: v }))
                  }
                  placeholder="Brand name"
                />
              </div>
              <div>
                <FieldLabel>Website URL</FieldLabel>
                <TextInput
                  value={workspaceDraft.websiteUrl}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, websiteUrl: v }))
                  }
                  placeholder="https://yourbrand.com"
                  type="url"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-border pt-6">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-muted">
                  Workspace Rules
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  Injected into every generated prompt to preserve brand identity.
                </p>
              </div>

              <div>
                <FieldLabel>Brand Description</FieldLabel>
                <TextArea
                  value={workspaceDraft.brandDescription}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, brandDescription: v }))
                  }
                  placeholder="Who is this brand and what do they stand for?"
                  rows={3}
                />
              </div>

              <div>
                <FieldLabel hint="Comma-separated keywords that define the brand aesthetic.">
                  Aesthetic Keywords
                </FieldLabel>
                <TextInput
                  value={workspaceDraft.aestheticKeywords}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, aestheticKeywords: v }))
                  }
                  placeholder="minimal, serene, organic, warm tones"
                />
              </div>

              <div>
                <FieldLabel hint="Comma-separated elements the AI must never include.">
                  Avoid Keywords
                </FieldLabel>
                <TextInput
                  value={workspaceDraft.avoidKeywords}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, avoidKeywords: v }))
                  }
                  placeholder="cluttered, neon, synthetic, harsh shadows"
                />
              </div>

              <div>
                <FieldLabel hint="Comma-separated materials associated with this brand.">
                  Materials
                </FieldLabel>
                <TextInput
                  value={workspaceDraft.materials}
                  onChange={(v) =>
                    setWorkspaceDraft((d) => ({ ...d, materials: v }))
                  }
                  placeholder="sterling silver, linen, natural stone"
                />
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ type: "closed" })}
              className="rounded-xl px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveWorkspace}
              disabled={!workspaceDraft.name.trim()}
              className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
            >
              {modal.editingId ? "Save Changes" : "Create Workspace"}
            </button>
          </div>
        </Modal>
      )}

      {/* Product Asset Manager */}
      {modal.type === "product-assets" && activeWorkspace && (() => {
        const assetProduct = activeWorkspace.products.find(
          (product) => product.id === modal.productId,
        );
        if (!assetProduct) return null;

        return (
          <Modal
            title="Product Asset Manager"
            subtitle={`Manage source-of-truth images for ${assetProduct.name}.`}
            wide
            onClose={() => setModal({ type: "closed" })}
          >
            <ProductAssetManager
              productName={assetProduct.name}
              productImages={assetDraft}
              confidence={
                assetProduct.productMemory.confidence ||
                assetProduct.analysis.confidenceScore
              }
              lastAnalyzed={
                assetProduct.lastAnalyzed ||
                (assetProduct.analysis.lastAnalyzedAt
                  ? new Date(assetProduct.analysis.lastAnalyzedAt).toISOString()
                  : "")
              }
              isReanalyzing={isReanalyzingAssets}
              onImagesChange={setAssetDraft}
              onReanalyze={reanalyzeProductAssets}
              showExtractionDiagnostics={developerModeEnabled}
              analysisDiagnostics={assetProduct.analysisDiagnostics}
            />
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal({ type: "closed" })}
                className="rounded-xl px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveProductAssets}
                disabled={isReanalyzingAssets}
                className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
              >
                Save Assets
              </button>
            </div>
          </Modal>
        );
      })()}

      {/* Product Modal */}
      {modal.type === "product" && (
        <Modal
          title={modal.editingId ? "Edit Product" : "Add Product"}
          subtitle="Paste a product URL to scrape gallery images and analyze Product Visual DNA with GPT-4.1 Vision."
          wide
          onClose={() => setModal({ type: "closed" })}
        >
          <div className="space-y-6">
            <div className="rounded-xl border-2 border-accent/30 bg-accent/5 p-5">
              <FieldLabel hint="Paste the live product page URL. Scraping fails on redirect or landing pages — upload images manually if needed.">
                Product URL
              </FieldLabel>
              <TextInput
                value={productDraft.productUrl}
                onChange={(v) =>
                  setProductDraft((d) => ({ ...d, productUrl: v }))
                }
                placeholder="https://yourbrand.com/products/example"
                type="url"
              />
              <p className="mt-2 text-[12px] leading-relaxed text-secondary">
                Required for URL scraping and vision re-analysis. Use the live
                product page, not a redirect or marketing landing page.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <button
                type="button"
                onClick={analyzeProductDraft}
                disabled={
                  isAnalyzingProductDraft || !productDraft.productUrl.trim()
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-[14px] font-semibold text-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isAnalyzingProductDraft ? (
                  <>
                    <Spinner />
                    Analyzing product…
                  </>
                ) : (
                  <>
                    <ScanIcon />
                    Analyze Product
                  </>
                )}
              </button>
              <p className="mt-3 text-[13px] text-secondary">
                {isAnalyzingProductDraft
                  ? "Scraping gallery images, downloading assets, and building Product Memory…"
                  : productAnalysisSummary(productDraft.analysis, productDraft)}
              </p>
              {productDraft.analysis.status === "failed" && productAnalysisError && (
                <p className="mt-2 whitespace-pre-wrap break-words text-[13px] text-red-400">
                  {productAnalysisError}
                </p>
              )}
              {(() => {
                const status = productMemoryStatus(productDraft);
                if (
                  !status.imagesDownloaded &&
                  !status.visualDnaAnalyzed &&
                  !status.memoryCreated
                ) {
                  return null;
                }
                return (
                  <div className="mt-4 space-y-3 rounded-xl border border-border/80 bg-surface/30 px-5 py-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
                      Product Memory
                    </p>
                    <ProductMemoryChecklist
                      items={[
                        {
                          done: status.imagesDownloaded,
                          label:
                            productDraft.productImages.length > 0
                              ? `Images downloaded (${productDraft.productImages.length})`
                              : "Images downloaded",
                        },
                        {
                          done: status.visualDnaAnalyzed,
                          label: "Visual DNA analyzed",
                        },
                        {
                          done: status.memoryCreated,
                          label: "Product Memory created",
                        },
                      ]}
                    />
                  </div>
                );
              })()}
              {productDraft.productImages.length > 0 && (
                <div className="mt-4">
                  <ProductAssetManager
                    productName={productDraft.name || "Product"}
                    productImages={productDraft.productImages}
                    confidence={
                      productDraft.productMemory.confidence ||
                      productDraft.analysis.confidenceScore
                    }
                    lastAnalyzed={productDraft.lastAnalyzed}
                    isReanalyzing={isReanalyzingProductDraft}
                    onImagesChange={(images) =>
                      persistProductDraftImages(images, {
                        resetExactProductAsset: true,
                      })
                    }
                    onReanalyze={reanalyzeProductDraft}
                    showExtractionDiagnostics={developerModeEnabled}
                    analysisDiagnostics={productDraft.analysisDiagnostics}
                  />
                </div>
              )}

              <div className="mt-4 rounded-xl border border-dashed border-border bg-card p-4">
                <p className="text-[13px] font-medium text-foreground">
                  Manual Product Image Upload
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  Use this when URL scraping returns no gallery images. Uploaded
                  images are saved locally and can be used for Exact Product.
                </p>
                <input
                  ref={productImageUploadInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(event) =>
                    void handleProductImageUpload(event.target.files)
                  }
                />
                <button
                  type="button"
                  onClick={() => productImageUploadInputRef.current?.click()}
                  disabled={isUploadingProductImages || isAnalyzingProductDraft}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-[13px] font-semibold text-secondary transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isUploadingProductImages ? (
                    <>
                      <Spinner />
                      Uploading images…
                    </>
                  ) : (
                    "Upload Product Images"
                  )}
                </button>
              </div>
              {hasProductVisualDna(productDraft.productVisualDna) && (
                <div className="mt-4 space-y-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <p className="text-[13px] font-medium text-emerald-300">
                    Product Visual DNA
                  </p>
                  {PRODUCT_VISUAL_DNA_FIELDS.map(({ key, label }) => {
                    const value = productDraft.productVisualDna[key].trim();
                    if (!value) return null;
                    return (
                      <p
                        key={key}
                        className="text-[13px] leading-relaxed text-secondary"
                      >
                        <span className="font-medium text-foreground">
                          {label}
                        </span>
                        {" · "}
                        {value}
                      </p>
                    );
                  })}
                </div>
              )}
              {productDraft.analysis.lastAnalyzedAt &&
                productDraft.analysis.status === "complete" && (
                  <p className="mt-1 text-[12px] text-muted">
                    Last analyzed{" "}
                    {formatProductAnalysisDate(
                      productDraft.analysis.lastAnalyzedAt,
                    )}
                    {productDraft.analysis.confidenceScore !== null &&
                      ` · ${productDraft.analysis.confidenceScore}% confidence`}
                  </p>
                )}
            </div>

            <div className="border-t border-divider pt-4">
              <button
                type="button"
                onClick={() => setProductShowAdvanced((current) => !current)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2 text-left transition-colors hover:bg-hover"
              >
                <span className="text-[14px] font-medium text-secondary">
                  Show Advanced Attributes
                </span>
                <ChevronToggle open={productShowAdvanced} />
              </button>

              {productShowAdvanced && (
                <div className="mt-4 space-y-4">
                  <p className="text-[13px] text-muted">
                    Override analyzed values or enter product details manually.
                  </p>
                  {PRODUCT_ADVANCED_FIELDS.map((field) => (
                    <div key={field.key}>
                      <FieldLabel hint={field.hint}>{field.label}</FieldLabel>
                      {field.multiline ? (
                        <TextArea
                          value={productDraft[field.key]}
                          onChange={(v) =>
                            setProductDraft((d) => ({ ...d, [field.key]: v }))
                          }
                          placeholder={field.placeholder}
                          rows={3}
                        />
                      ) : (
                        <TextInput
                          value={productDraft[field.key]}
                          onChange={(v) =>
                            setProductDraft((d) => ({ ...d, [field.key]: v }))
                          }
                          placeholder={field.placeholder}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ type: "closed" })}
              className="rounded-xl px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveProduct}
              disabled={
                !productDraft.name.trim() ||
                isAnalyzingProductDraft ||
                isUploadingProductImages ||
                isReanalyzingProductDraft
              }
              className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
            >
              {modal.editingId ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </Modal>
      )}

      {/* Preset Modal */}
      {modal.type === "preset" && (
        <Modal
          title={modal.editingId ? "Edit Preset" : "Save Preset"}
          subtitle={
            activeWorkspace
              ? `Preset for ${activeWorkspace.name}`
              : undefined
          }
          wide
          onClose={() => setModal({ type: "closed" })}
        >
          <div className="space-y-4">
            <div>
              <FieldLabel>Preset Name</FieldLabel>
              <TextInput
                value={presetDraft.name}
                onChange={(v) =>
                  setPresetDraft((d) => ({ ...d, name: v }))
                }
                placeholder="e.g. Social Grid, Campaign Hero"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Creative Type</FieldLabel>
                <Combobox
                  value={presetDraft.creativeType}
                  onChange={(value) =>
                    setPresetDraft((draft) => ({
                      ...draft,
                      creativeType: value as CreativeType,
                    }))
                  }
                  options={CREATIVE_TYPES.map((type) => ({
                    value: type.value,
                    label: type.label,
                  }))}
                  searchPlaceholder="Search creative types…"
                />
              </div>

              <div>
                <FieldLabel>Visual Direction</FieldLabel>
                <Combobox
                  value={presetDraft.visualDirection}
                  onChange={(value) =>
                    setPresetDraft((draft) => ({
                      ...draft,
                      visualDirection: value as VisualDirection,
                    }))
                  }
                  options={VISUAL_DIRECTIONS.map((direction) => ({
                    value: direction.value,
                    label: direction.label,
                  }))}
                  searchPlaceholder="Search directions…"
                />
              </div>
            </div>

            <SegmentedControl
              label="Output Quality"
              variant="tool"
              options={["2k", "4k"] as OutputQuality[]}
              value={presetDraft.outputQuality}
              onChange={(v) =>
                setPresetDraft((d) => ({ ...d, outputQuality: v }))
              }
              formatOption={(option) => option.toUpperCase()}
            />

            <SegmentedControl
              label="Aspect Ratio"
              variant="tool"
              options={ASPECT_RATIOS}
              value={presetDraft.aspectRatio}
              onChange={(v) =>
                setPresetDraft((d) => ({ ...d, aspectRatio: v }))
              }
            />

            <div>
              <FieldLabel>Notes</FieldLabel>
              <TextArea
                value={presetDraft.notes}
                onChange={(v) =>
                  setPresetDraft((d) => ({ ...d, notes: v }))
                }
                placeholder="Creative direction saved with this preset…"
                rows={3}
              />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ type: "closed" })}
              className="rounded-xl px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={savePreset}
              disabled={!presetDraft.name.trim()}
              className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
            >
              {modal.editingId ? "Save Changes" : "Save Preset"}
            </button>
          </div>
        </Modal>
      )}

      {/* Visual DNA Modal */}
      {modal.type === "visual-dna" && (
        <Modal
          title={modal.editingId ? "Edit Reference" : "Add Reference"}
          subtitle="Enter brand name, website URL, and weight — then analyze to extract visual style."
          wide
          onClose={() => setModal({ type: "closed" })}
        >
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Brand Name</FieldLabel>
                <TextInput
                  value={visualDnaDraft.brandName}
                  onChange={(v) =>
                    setVisualDnaDraft((d) => ({ ...d, brandName: v }))
                  }
                  placeholder="Brand name"
                />
              </div>
              <div>
                <FieldLabel>Website URL</FieldLabel>
                <TextInput
                  value={visualDnaDraft.url}
                  onChange={(v) =>
                    setVisualDnaDraft((d) => ({ ...d, url: v }))
                  }
                  placeholder="https://yourbrand.com"
                  type="url"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <FieldLabel>Weight</FieldLabel>
                <span className="text-[14px] font-semibold tabular-nums text-accent">
                  {visualDnaDraft.weight}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={visualDnaDraft.weight}
                onChange={(e) =>
                  setVisualDnaDraft((d) => ({
                    ...d,
                    weight: Number(e.target.value),
                  }))
                }
                className="h-1.5 w-full cursor-pointer rounded-full"
              />
              <p
                className={`mt-2 text-[13px] ${
                  projectedVisualDnaTotal === 100
                    ? "text-accent"
                    : "text-amber-400"
                }`}
              >
                Total weight after save: {projectedVisualDnaTotal}% / 100%
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <button
                type="button"
                onClick={analyzeVisualDnaDraft}
                disabled={
                  isAnalyzingVisualDnaDraft ||
                  !visualDnaDraft.url.trim() ||
                  !visualDnaDraft.brandName.trim()
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-[14px] font-semibold text-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isAnalyzingVisualDnaDraft ? (
                  <>
                    <Spinner />
                    Analyzing website…
                  </>
                ) : (
                  <>
                    <ScanIcon />
                    Analyze Website
                  </>
                )}
              </button>
              <p className="mt-3 text-[13px] text-secondary">
                {isAnalyzingVisualDnaDraft
                  ? "Scraping reference images and analyzing brand aesthetic, object photography, and material lighting with GPT-4.1 Vision…"
                  : hasVisualDnaStyleAttributes(visualDnaDraft)
                    ? visualDnaAnalysisSummary({
                        ...visualDnaDraft,
                        id: "draft",
                      })
                    : "Automatically fills style attributes from the website."}
              </p>
              {visualDnaDraft.analysis.lastAnalyzedAt &&
                visualDnaDraft.analysis.status === "complete" && (
                  <>
                    <p className="mt-1 text-[12px] text-muted">
                      Last analyzed{" "}
                      {formatAnalysisDate(visualDnaDraft.analysis.lastAnalyzedAt)}
                    </p>
                    {buildReferenceMaterialProfileSummary(
                      visualDnaDraft.referenceMaterialProfile,
                    ) && (
                      <p className="mt-2 text-[13px] text-secondary">
                        Materials:{" "}
                        {buildReferenceMaterialProfileSummary(
                          visualDnaDraft.referenceMaterialProfile,
                        )}
                      </p>
                    )}
                    {formatPhotographyProfileSummary(
                      visualDnaDraft.photographyProfile,
                    ) && (
                      <p className="mt-1 text-[13px] text-secondary">
                        Photography:{" "}
                        {formatPhotographyProfileSummary(
                          visualDnaDraft.photographyProfile,
                        )}
                      </p>
                    )}
                  </>
                )}
            </div>

            <div className="border-t border-divider pt-4">
              <button
                type="button"
                onClick={() => setVisualDnaShowAdvanced((current) => !current)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2 text-left transition-colors hover:bg-hover"
              >
                <span className="text-[14px] font-medium text-secondary">
                  Show Advanced Attributes
                </span>
                <ChevronToggle open={visualDnaShowAdvanced} />
              </button>

              {visualDnaShowAdvanced && (
                <div className="mt-4 space-y-4">
                  <p className="text-[13px] text-muted">
                    Override analyzed values or enter style attributes manually.
                  </p>
                  {VISUAL_DNA_STYLE_FIELDS.map((field) => (
                    <div key={field.key}>
                      <FieldLabel>{field.label}</FieldLabel>
                      <TextInput
                        value={visualDnaDraft[field.key]}
                        onChange={(v) =>
                          setVisualDnaDraft((d) => ({ ...d, [field.key]: v }))
                        }
                        placeholder={field.placeholder}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ type: "closed" })}
              className="rounded-xl px-4 py-2.5 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveVisualDnaReference}
              disabled={
                !visualDnaDraft.brandName.trim() ||
                isAnalyzingVisualDnaDraft
              }
              className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-accent-hover disabled:opacity-40"
            >
              {modal.editingId ? "Save Changes" : "Add Reference"}
            </button>
          </div>
        </Modal>
      )}

      {modal.type === "settings" && (
        <Modal
          title="Provider Settings"
          subtitle="Configure API keys, models, and cost estimates for OpenAI and Gemini."
          wide
          onClose={() => setModal({ type: "closed" })}
        >
          <ProviderSettingsForm
            settings={providerSettingsDraft}
            onChange={setProviderSettingsDraft}
            openAiEnvConfigured={openAiEnvConfigured}
            onSave={saveProviderSettingsFromModal}
            saved={settingsSaved}
          />
          <div className="mt-6 rounded-xl border border-violet-500/25 bg-violet-500/5 px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[14px] font-semibold text-violet-200">
                  Developer Mode
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  Show diagnostics on the main page and enable Gemini Quick Test
                  below.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={developerModeEnabled}
                onClick={() => {
                  const next = !developerModeEnabled;
                  setDeveloperModeEnabled(next);
                  setDeveloperModeEnabledState(next);
                }}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  developerModeEnabled ? "bg-violet-500" : "bg-surface"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-soft transition-transform ${
                    developerModeEnabled ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>
          {developerModeEnabled && (
            <div className="mt-4">
              <GeminiQuickTestPanel
                settings={providerSettingsDraft}
                developerModeEnabled={developerModeEnabled}
              />
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/* ─── Icons ─────────────────────────────────────────────────────────────── */

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2.5v9M2.5 7h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M8.5 2.5l3 3L5 12H2v-3L8.5 2.5z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 4h9M5.5 4V3h3v1M5 4v7.5h4V4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 5V2.5A.5.5 0 01.5 2H2m10 0h1.5a.5.5 0 01.5.5V5M2 9v2.5a.5.5 0 00.5.5H2m10 0h1.5a.5.5 0 00.5-.5V9"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 12s-4.5-3-4.5-6a2.5 2.5 0 014.5-1.5A2.5 2.5 0 0111.5 6C11.5 9 7 12 7 12z"
        stroke="currentColor"
        fill={filled ? "currentColor" : "none"}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2.5v6M4.5 7.5L7 10l2.5-2.5M3 11.5h8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M9 2l1.2 4.8L15 9l-4.8 1.2L9 15l-1.2-4.8L3 9l4.8-1.2L9 2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
    >
      <circle
        cx="9"
        cy="9"
        r="7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.25"
      />
      <path
        d="M16 9a7 7 0 00-7-7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
