import {
  createManualProductAnalysis,
  type ProductAnalysis,
} from "@/lib/productAnalysis";
import type { ProductRules, WorkspaceRules } from "@/lib/promptGenerator";
import {
  normalizeExactProductAsset,
  type ExactProductAsset,
} from "@/lib/exactProduct";
import {
  normalizeProductImages,
  normalizeProductMemory,
  type ProductImage,
  type ProductMemory,
} from "@/lib/productMemory";
import {
  normalizeProductAnalysisDiagnostics,
  type ProductAnalysisDiagnostics,
} from "@/lib/productAnalysisDiagnostics";
import {
  normalizeProductVisualDna,
  type ProductVisualDna,
} from "@/lib/productVisualDna";
import type { VisualDnaReference } from "@/lib/visualDna";
import { normalizeVisualDnaReference } from "@/lib/visualDna";

export type StoredProduct = {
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

export type StoredGenerationPreset = {
  id: string;
  name: string;
  creativeType: string;
  visualDirection: string;
  notes: string;
  aspectRatio: string;
  outputQuality: string;
};

export type StoredWorkspace = {
  id: string;
  name: string;
  websiteUrl: string;
  products: StoredProduct[];
  presets: StoredGenerationPreset[];
  visualDnaReferences: VisualDnaReference[];
} & WorkspaceRules;

const STORAGE_KEY = "orbi-workspaces";

function isProductAnalysis(value: unknown): value is ProductAnalysis {
  if (!value || typeof value !== "object") return false;
  const analysis = value as ProductAnalysis;
  return (
    (analysis.sourceMode === "manual" || analysis.sourceMode === "analyzed") &&
    (analysis.status === "idle" ||
      analysis.status === "analyzing" ||
      analysis.status === "complete" ||
      analysis.status === "failed") &&
    (analysis.lastAnalyzedAt === null ||
      typeof analysis.lastAnalyzedAt === "number") &&
    (analysis.confidenceScore === null ||
      typeof analysis.confidenceScore === "number")
  );
}

function normalizeProductRules(value: unknown): ProductRules {
  const rules = (value ?? {}) as Partial<ProductRules>;
  return {
    productDescription:
      typeof rules.productDescription === "string"
        ? rules.productDescription
        : "",
    materials: typeof rules.materials === "string" ? rules.materials : "",
    visualDetails:
      typeof rules.visualDetails === "string" ? rules.visualDetails : "",
    themes: typeof rules.themes === "string" ? rules.themes : "",
    avoidKeywords:
      typeof rules.avoidKeywords === "string" ? rules.avoidKeywords : "",
  };
}

function normalizeProduct(value: unknown): StoredProduct | null {
  if (!value || typeof value !== "object") return null;
  const product = value as Partial<StoredProduct>;
  if (typeof product.id !== "string" || typeof product.name !== "string") {
    return null;
  }

  return {
    id: product.id,
    name: product.name,
    productUrl:
      typeof product.productUrl === "string" ? product.productUrl : "",
    analysis: isProductAnalysis(product.analysis)
      ? product.analysis
      : createManualProductAnalysis(),
    productImages: normalizeProductImages(product.productImages),
    productVisualDna: normalizeProductVisualDna(product.productVisualDna),
    productMemory: normalizeProductMemory(product.productMemory),
    exactProductAsset: normalizeExactProductAsset(product.exactProductAsset),
    lastAnalyzed:
      typeof product.lastAnalyzed === "string" ? product.lastAnalyzed : "",
    analysisDiagnostics: normalizeProductAnalysisDiagnostics(
      product.analysisDiagnostics,
    ),
    ...normalizeProductRules(product),
  };
}

function normalizeWorkspaceRules(value: unknown): WorkspaceRules {
  const rules = (value ?? {}) as Partial<WorkspaceRules>;
  return {
    brandDescription:
      typeof rules.brandDescription === "string" ? rules.brandDescription : "",
    aestheticKeywords:
      typeof rules.aestheticKeywords === "string"
        ? rules.aestheticKeywords
        : "",
    avoidKeywords:
      typeof rules.avoidKeywords === "string" ? rules.avoidKeywords : "",
    materials: typeof rules.materials === "string" ? rules.materials : "",
  };
}

function normalizeWorkspace(value: unknown): StoredWorkspace | null {
  if (!value || typeof value !== "object") return null;
  const workspace = value as Partial<StoredWorkspace>;
  if (typeof workspace.id !== "string" || typeof workspace.name !== "string") {
    return null;
  }

  const products = Array.isArray(workspace.products)
    ? workspace.products
        .map(normalizeProduct)
        .filter((product): product is StoredProduct => product !== null)
    : [];

  const presets = Array.isArray(workspace.presets)
    ? workspace.presets.filter(
        (preset): preset is StoredGenerationPreset =>
          Boolean(
            preset &&
              typeof preset === "object" &&
              typeof (preset as StoredGenerationPreset).id === "string" &&
              typeof (preset as StoredGenerationPreset).name === "string",
          ),
      )
    : [];

  const visualDnaReferences = Array.isArray(workspace.visualDnaReferences)
    ? workspace.visualDnaReferences
        .filter(
          (reference) =>
            Boolean(
              reference &&
                typeof reference === "object" &&
                typeof (reference as VisualDnaReference).id === "string" &&
                typeof (reference as VisualDnaReference).brandName === "string",
            ),
        )
        .map((reference) =>
          normalizeVisualDnaReference(
            reference as Partial<VisualDnaReference> & {
              id: string;
              brandName: string;
            },
          ),
        )
    : [];

  return {
    id: workspace.id,
    name: workspace.name,
    websiteUrl:
      typeof workspace.websiteUrl === "string" ? workspace.websiteUrl : "",
    products,
    presets,
    visualDnaReferences,
    ...normalizeWorkspaceRules(workspace),
  };
}

export function loadWorkspaces<T extends StoredWorkspace>(
  fallback: T[],
): T[] {
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;

    const workspaces = parsed
      .map(normalizeWorkspace)
      .filter((workspace): workspace is StoredWorkspace => workspace !== null);

    return workspaces.length > 0 ? (workspaces as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export type AnalysisPersistMeta = {
  name: string;
  imageCount: number;
};

export function stripWorkspaceForStorage(
  workspace: StoredWorkspace,
): StoredWorkspace {
  return {
    ...workspace,
    products: workspace.products.map((product) => ({
      ...product,
      analysisDiagnostics: undefined,
    })),
  };
}

export function persistWorkspaces(
  workspaces: StoredWorkspace[],
  options?: { analysisProduct?: AnalysisPersistMeta },
): void {
  if (typeof window === "undefined") return;

  if (options?.analysisProduct) {
    console.log(
      "[analysis] persisted",
      options.analysisProduct.name,
      options.analysisProduct.imageCount,
    );
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaces));
    return;
  } catch (error) {
    console.warn(
      "[workspaces] full persist failed, retrying without analysis diagnostics",
      error,
    );
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(workspaces.map(stripWorkspaceForStorage)),
    );
  } catch (error) {
    console.error("[workspaces] persist failed", error);
  }
}

export function getStoredProductImageCount(
  workspaceId: string,
  productId: string,
): number | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;

    for (const workspaceValue of parsed) {
      const workspace = normalizeWorkspace(workspaceValue);
      if (!workspace || workspace.id !== workspaceId) continue;

      const product = workspace.products.find((item) => item.id === productId);
      return product?.productImages.length ?? null;
    }

    return null;
  } catch {
    return null;
  }
}
