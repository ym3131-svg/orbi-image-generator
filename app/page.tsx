"use client";

import {
  computeJobAverageScores,
  createPendingGenerationJob,
  recoverStrandedGenerationJobs,
  saveGenerationHistory,
  toggleJobImageFavorite,
  type GenerationJob,
  type JobImage,
} from "@/lib/generationJobs";
import {
  buildJobImagesFromIndex,
  createFailedJobImage,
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
  type VisualDnaReference,
} from "@/lib/visualDna";
import { importReferenceBrand } from "@/lib/referenceBrandImport";
import { mergeBrandImportCreativeReferences } from "@/lib/creativeReferences";
import {
  EMPTY_PRODUCT_VISUAL_DNA,
} from "@/lib/productVisualDna";
import {
  getPrimaryProductImage,
} from "@/lib/exactProduct";
import {
  DEFAULT_PRODUCT_FIDELITY,
  getSourceOfTruthImages,
  type ProductFidelity,
  type ProductImage,
} from "@/lib/productMemory";
import {
  averageBrandMatchScore,
  averageFinalScore,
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
  buildScoredAttempt,
  partitionScoredAttempts,
  selectBestScoredAttempt,
  type ScoredGenerationAttempt,
} from "@/lib/generationScoring";
import {
  averageProductMatchScore,
  scoreProductMatch,
  type ProductMatchScore,
} from "@/lib/productMatchScore";
import {
  isProductPreservationSafe,
  toProductPreservationRecord,
} from "@/lib/productPreservation";
import {
  normalizeOutputCount,
  type AspectRatio,
  type CreativeType,
  type GenerationMode,
  type OutputCount,
  type OutputQuality,
  type VisualDirection,
  type WorkspaceRules,
} from "@/lib/promptGenerator";
import {
  assignPromptsToProviders,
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
import { ProductDiagnosticsPanel } from "@/components/ProductDiagnosticsPanel";
import {
  ProviderHealthPanel,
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
import {
  ProviderSettingsForm,
  createEmptyProviderSettingsDraft,
} from "@/components/ProviderSettingsForm";
import {
  ASPECT_RATIOS,
  CREATIVE_TYPES,
  EMPTY_WORKSPACE_RULES,
  generationModeLabel,
  VISUAL_DIRECTIONS,
  type GenerationPreset,
  type PresetDraft,
  type Workspace,
} from "@/lib/workspaceModel";
import { INITIAL_WORKSPACES } from "@/lib/seedWorkspaces";
import {
  FieldLabel,
  FormSection,
  Modal,
  OrbiMark,
  SectionTitle,
  TextArea,
  TextInput,
} from "@/components/ui";
import { GenerationPresetsPanel } from "@/components/GenerationPresetsPanel";
import { ImageGalleryPanel } from "@/components/ImageGalleryPanel";
import { RecentGenerationsPanel } from "@/components/RecentGenerationsPanel";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/* ─── Types ─────────────────────────────────────────────────────────────── */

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
  | { type: "preset"; editingId?: string }
  | { type: "settings" };

/* ─── Constants ─────────────────────────────────────────────────────────── */

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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

  const [presetDraft, setPresetDraft] = useState<PresetDraft>({
    name: "",
    creativeType: "product-photography",
    visualDirection: "clean-minimal",
    notes: "",
    aspectRatio: "1:1",
    outputQuality: "2k",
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
            const { previousAttempts } = partitionScoredAttempts(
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
    const resolvedCampaignType = resolveEffectiveCampaignType(
      campaignProductGroups,
      campaignSettings,
    );
    let prompts: string[] = [];
    let images: JobImage[] = [];

    const campaignProductLabel =
      campaignProductGroups.length === 1
        ? campaignProductGroups[0]!.label
        : `${campaignProductGroups.length} products`;

    const pendingJob = createPendingGenerationJob({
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

