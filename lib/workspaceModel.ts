import type { ProductAnalysis } from "@/lib/productAnalysis";
import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import type { ExactProductAsset } from "@/lib/exactProduct";
import type { ProductImage, ProductMemory } from "@/lib/productMemory";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import type {
  AspectRatio,
  CreativeType,
  GenerationMode,
  OutputQuality,
  ProductRules,
  VisualDirection,
  WorkspaceRules,
} from "@/lib/promptGenerator";
import type { VisualDnaReference } from "@/lib/visualDna";

export type Product = {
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

export type Workspace = {
  id: string;
  name: string;
  websiteUrl: string;
  products: Product[];
  presets: GenerationPreset[];
  visualDnaReferences: VisualDnaReference[];
} & WorkspaceRules;

export type GenerationPreset = {
  id: string;
  name: string;
  creativeType: CreativeType;
  visualDirection: VisualDirection;
  notes: string;
  aspectRatio: AspectRatio;
  outputQuality: OutputQuality;
};

export type PresetDraft = Omit<GenerationPreset, "id">;

export const EMPTY_WORKSPACE_RULES: WorkspaceRules = {
  brandDescription: "",
  aestheticKeywords: "",
  avoidKeywords: "",
  materials: "",
};

export const CREATIVE_TYPES: { value: CreativeType; label: string }[] = [
  { value: "product-photography", label: "Product Photography" },
  { value: "lifestyle", label: "Lifestyle" },
  { value: "social-media", label: "Social Media" },
  { value: "brand-campaign", label: "Brand Campaign" },
  { value: "editorial", label: "Editorial" },
];

export const VISUAL_DIRECTIONS: { value: VisualDirection; label: string }[] = [
  { value: "clean-minimal", label: "Clean & Minimal" },
  { value: "warm-organic", label: "Warm & Organic" },
  { value: "bold-modern", label: "Bold & Modern" },
  { value: "luxury-refined", label: "Luxury & Refined" },
];

export const ASPECT_RATIOS: AspectRatio[] = ["1:1", "4:5", "16:9", "9:16"];

export const GENERATION_MODES: {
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

export function creativeTypeLabel(value: CreativeType) {
  return CREATIVE_TYPES.find((t) => t.value === value)?.label ?? value;
}

export function generationModeLabel(value: GenerationMode) {
  return GENERATION_MODES.find((mode) => mode.value === value)?.label ?? value;
}
