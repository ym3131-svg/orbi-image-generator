import type { VisualDnaReference } from "@/lib/visualDna";
import { extractVisualDnaCues } from "@/lib/visualDna";
import {
  buildMaterialProfileRendering,
  resolveProductMaterialCategories,
} from "@/lib/materialLighting";
import {
  buildObjectPhotographyProfilePrompt,
  buildPhotographyCameraPhrase,
  pickBestPhotographyProfile,
  resolvePhotographyComposition,
} from "@/lib/photographyProfile";
import {
  buildProductVisualDnaSubject,
  hasProductVisualDna,
  type ProductVisualDna,
} from "@/lib/productVisualDna";
import type { ProductFidelity, ProductMemory, ProductImage } from "@/lib/productMemory";
import { DEFAULT_PRODUCT_FIDELITY } from "@/lib/productMemory";
import { buildProductSourceOfTruthBlock } from "@/lib/productPrompt";
import {
  buildExactSceneVariation,
} from "@/lib/promptGeneratorExact";
import { buildPhotographyVariation } from "@/lib/promptGeneratorPhotography";
import {
  isPhotographyMode,
  isPreservationMode,
} from "@/lib/productFidelity";

export type CreativeType =
  | "product-photography"
  | "lifestyle"
  | "social-media"
  | "brand-campaign"
  | "editorial";

export type VisualDirection =
  | "clean-minimal"
  | "warm-organic"
  | "bold-modern"
  | "luxury-refined";

export type OutputQuality = "2k" | "4k";
export type AspectRatio = "1:1" | "4:5" | "16:9" | "9:16";

export const OUTPUT_COUNTS = [6, 12, 24] as const;
export type OutputCount = (typeof OUTPUT_COUNTS)[number];

export type GenerationMode = "exploration" | "production" | "campaign";

export type WorkspaceRules = {
  brandDescription: string;
  aestheticKeywords: string;
  avoidKeywords: string;
  materials: string;
};

export type ProductRules = {
  productDescription: string;
  materials: string;
  visualDetails: string;
  themes: string;
  avoidKeywords: string;
};

export type PromptGeneratorInput = {
  workspace: {
    name: string;
    websiteUrl: string;
  } & WorkspaceRules;
  product: {
    name: string;
    productVisualDna?: ProductVisualDna | null;
    productMemory?: ProductMemory | null;
    productImages?: ProductImage[];
  } & ProductRules;
  productFidelity?: ProductFidelity;
  visualDnaReferences: VisualDnaReference[];
  creativeType: CreativeType;
  visualDirection: VisualDirection;
  outputQuality: OutputQuality;
  aspectRatio: AspectRatio;
  outputCount: OutputCount;
  generationMode: GenerationMode;
  notes: string;
};

const CAMERA_ANGLES = [
  "eye-level straight-on hero angle",
  "45-degree three-quarter view revealing depth and form",
  "low-angle hero shot emphasizing presence and stature",
  "slight overhead flat-lay at 30 degrees",
  "macro close-up isolating material texture and craftsmanship",
  "high-angle editorial overview with generous negative space",
  "profile side view highlighting silhouette and proportions",
  "dynamic Dutch angle adding subtle visual tension",
  "intimate close-up at arm's length distance",
  "wide establishing angle placing the product in context",
  "over-the-shoulder perspective suggesting human interaction",
  "top-down geometric flat-lay with precise alignment",
];

const COMPOSITIONS = [
  "centered symmetrical composition with balanced negative space",
  "rule-of-thirds placement with breathing room on the left",
  "minimal composition dominated by clean white space",
  "tight crop where the product fills 70% of the frame",
  "layered depth with foreground blur leading to sharp product focus",
  "diagonal leading lines drawing the eye toward the product",
  "asymmetric balance with props arranged on one side only",
  "floating product isolated against an uncluttered backdrop",
  "environmental composition integrating subtle contextual elements",
  "grid-aligned layout with precise geometric spacing",
  "intimate vignette framing the product within soft edges",
  "expansive wide composition with the product as a focal anchor",
];

const LIGHTING_SETUPS = [
  "soft diffused studio lighting with gentle wrap-around shadows",
  "natural window light from the left creating soft directional falloff",
  "warm golden-hour sunlight with long, delicate shadows",
  "bright even overcast daylight for true-to-life color accuracy",
  "dramatic rim lighting separating the product from a dark background",
  "high-key lighting on a seamless white backdrop",
  "moody low-key lighting with a single accent highlight",
  "dappled natural light filtering through organic textures",
  "backlit translucency revealing material depth and luminosity",
  "cool-toned studio strobe with crisp specular highlights",
  "warm candlelit ambiance with soft amber color temperature",
  "balanced three-point studio lighting with controlled contrast",
];

const SCENE_CONTEXTS = [
  "on a matte stone surface with subtle texture",
  "resting on raw linen fabric with natural folds",
  "placed on a polished marble plinth",
  "set against a seamless gradient backdrop",
  "on a warm wooden surface with visible grain",
  "floating above a reflective glass surface with soft mirror",
  "nestled among dried botanical elements",
  "on a hand-crafted ceramic tray",
  "against a textured plaster wall in soft neutral tones",
  "on a minimalist concrete shelf",
  "surrounded by soft shadow gradients with no visible horizon",
  "on a velvet display cushion with rich tactile depth",
];

const CREATIVE_TYPE_FRAMES: Record<CreativeType, string[]> = {
  "product-photography": [
    "Product photograph",
    "Studio product shot",
    "Catalog product image",
    "E-commerce product frame",
  ],
  lifestyle: [
    "Lifestyle photograph",
    "In-context lifestyle scene",
    "Everyday lifestyle moment",
    "Lifestyle product scene",
  ],
  "social-media": [
    "Social media photograph",
    "Instagram-ready product frame",
    "Social feed product image",
    "Shareable product visual",
  ],
  "brand-campaign": [
    "Campaign photograph",
    "Campaign key visual",
    "Brand campaign frame",
    "Campaign product image",
  ],
  editorial: [
    "Editorial product photograph",
    "Magazine-style editorial frame",
    "Editorial product feature",
    "Art-directed editorial image",
  ],
};

const VISUAL_DIRECTION_OFFSET: Record<VisualDirection, number> = {
  "clean-minimal": 0,
  "warm-organic": 3,
  "bold-modern": 6,
  "luxury-refined": 9,
};

const PROMPT_WORD_MIN = 50;
const PROMPT_WORD_MAX = 100;

export function normalizeOutputCount(value: unknown): OutputCount {
  if (value === 6 || value === 12 || value === 24) {
    return value;
  }

  if (typeof value === "number") {
    if (value <= 6) return 6;
    if (value <= 12) return 12;
  }

  return 12;
}

export function normalizeGenerationMode(value: unknown): GenerationMode {
  if (
    value === "exploration" ||
    value === "production" ||
    value === "campaign"
  ) {
    return value;
  }

  return "production";
}

type VariationIndices = {
  frameIdx: number;
  camIdx: number;
  compIdx: number;
  lightIdx: number;
  sceneIdx: number;
};

function batchSeed(input: PromptGeneratorInput): number {
  const key = `${input.creativeType}|${input.visualDirection}|${input.workspace.name}|${input.product.name}`;
  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }

  return hash;
}

function decomposeBaseIndex(
  index: number,
  creativeType: CreativeType,
): VariationIndices {
  const frames = CREATIVE_TYPE_FRAMES[creativeType];
  const nFrame = frames.length;
  const nCam = CAMERA_ANGLES.length;
  const nComp = COMPOSITIONS.length;
  const nLight = LIGHTING_SETUPS.length;
  const nScene = SCENE_CONTEXTS.length;

  let rest = index;
  const frameIdx = rest % nFrame;
  rest = Math.floor(rest / nFrame);
  const camIdx = rest % nCam;
  rest = Math.floor(rest / nCam);
  const compIdx = rest % nComp;
  rest = Math.floor(rest / nComp);
  const lightIdx = rest % nLight;
  rest = Math.floor(rest / nLight);
  const sceneIdx = rest % nScene;

  return { frameIdx, camIdx, compIdx, lightIdx, sceneIdx };
}

function decomposeIndex(
  promptIndex: number,
  creativeType: CreativeType,
  mode: GenerationMode,
  seed: number,
): VariationIndices {
  const nLight = LIGHTING_SETUPS.length;
  const nScene = SCENE_CONTEXTS.length;

  if (mode === "exploration") {
    return decomposeBaseIndex(promptIndex * 11, creativeType);
  }

  const base = decomposeBaseIndex(seed, creativeType);

  if (mode === "production") {
    return {
      frameIdx: base.frameIdx,
      camIdx: base.camIdx,
      compIdx: base.compIdx,
      lightIdx: (base.lightIdx + promptIndex) % nLight,
      sceneIdx: (base.sceneIdx + promptIndex * 2) % nScene,
    };
  }

  const subtleSceneCount = Math.min(4, nScene);
  return {
    frameIdx: base.frameIdx,
    camIdx: base.camIdx,
    compIdx: base.compIdx,
    lightIdx: base.lightIdx,
    sceneIdx: (base.sceneIdx + promptIndex) % subtleSceneCount,
  };
}

function maxUniqueCombinations(creativeType: CreativeType): number {
  return (
    CREATIVE_TYPE_FRAMES[creativeType].length *
    CAMERA_ANGLES.length *
    COMPOSITIONS.length *
    LIGHTING_SETUPS.length *
    SCENE_CONTEXTS.length
  );
}

function styleGuideSeed(rules: WorkspaceRules, productThemes: string): number {
  const key = [
    rules.aestheticKeywords,
    rules.materials,
    rules.avoidKeywords,
    productThemes,
  ].join("|");
  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }

  return hash;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function ensureSentence(text: string): string {
  const trimmed = text.trim().replace(/\.$/, "");
  return trimmed ? `${trimmed}.` : "";
}

function enforceWordRange(text: string): string {
  const normalized = text.replace(/\s+/g, " ").replace(/\.\s*\./g, ".").trim();
  const words = normalized.split(/\s+/).filter(Boolean);

  if (words.length <= PROMPT_WORD_MAX) {
    return normalized.endsWith(".") ? normalized : `${normalized}.`;
  }

  const trimmed = words.slice(0, PROMPT_WORD_MAX).join(" ");
  return trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
}

function buildSubject(input: PromptGeneratorInput): string {
  const { product } = input;
  const visualDna = product.productVisualDna;

  if (visualDna && hasProductVisualDna(visualDna)) {
    return buildProductVisualDnaSubject(product.name, visualDna);
  }

  let subject = product.name;

  if (product.visualDetails.trim()) {
    subject += ` with ${product.visualDetails.trim()}`;
  }

  return subject;
}

function buildVisibleMaterials(
  input: PromptGeneratorInput,
  dnaMaterial: string,
): string {
  const visualDna = input.product.productVisualDna;

  if (visualDna?.materials.trim()) {
    return `Visible materials include ${visualDna.materials.trim()}`;
  }

  const materials = [
    ...input.product.materials.split(","),
    ...input.workspace.materials.split(","),
  ]
    .map((value) => value.trim())
    .filter(Boolean);

  const unique = [...new Set(materials)];

  if (dnaMaterial.trim()) {
    return dnaMaterial.trim();
  }

  if (unique.length === 0) {
    return "";
  }

  return `Visible materials include ${unique.slice(0, 4).join(", ")}`;
}

function buildProductColorPhrase(input: PromptGeneratorInput): string {
  const colors = input.product.productVisualDna?.colors.trim();
  if (!colors) return "";

  return `Color palette: ${colors}`;
}

function buildProductFinishesPhrase(input: PromptGeneratorInput): string {
  const finishes = input.product.productVisualDna?.finishes.trim();
  if (!finishes) return "";

  return `Surface finishes: ${finishes}`;
}

function buildAvoidPhrase(input: PromptGeneratorInput): string {
  const avoids = [
    ...input.workspace.avoidKeywords.split(","),
    ...input.product.avoidKeywords.split(","),
  ]
    .map((value) => value.trim())
    .filter(Boolean);

  const unique = [...new Set(avoids)].slice(0, 5);
  if (unique.length === 0) return "";

  return `Exclude ${unique.join(", ")}`;
}

function buildAestheticLightingPhrase(
  dnaLighting: string,
  lightIdx: number,
  guideSeed: number,
  directionOffset: number,
): string {
  return (
    dnaLighting ||
    LIGHTING_SETUPS[(lightIdx + guideSeed + directionOffset) % LIGHTING_SETUPS.length]
  );
}

function buildMaterialRenderingPhrase(input: PromptGeneratorInput): string {
  const productCategories = resolveProductMaterialCategories({
    productVisualDnaMaterials: input.product.productVisualDna?.materials,
    productMaterials: input.product.materials,
    workspaceMaterials: input.workspace.materials,
    productVisualDnaCategory: input.product.productVisualDna?.category,
    productVisualDnaFinishes: input.product.productVisualDna?.finishes,
  });

  return buildMaterialProfileRendering(
    input.visualDnaReferences,
    productCategories,
  );
}

function buildObjectPhotographyPhrase(input: PromptGeneratorInput): string {
  return buildObjectPhotographyProfilePrompt(input.visualDnaReferences, {
    name: input.product.name,
    category: input.product.productVisualDna?.category,
    materials: input.product.productVisualDna?.materials ?? input.product.materials,
  });
}

function resolvePhotographyContext(input: PromptGeneratorInput) {
  return pickBestPhotographyProfile(input.visualDnaReferences, {
    name: input.product.name,
    category: input.product.productVisualDna?.category,
    materials: input.product.productVisualDna?.materials ?? input.product.materials,
  })?.photographyProfile;
}

function formatEnvironment(background: string, scene: string): string {
  const value = background.trim() || scene.trim();
  if (!value) return "";

  if (/^(on |against |resting |placed |set |surrounded|floating|nestled)/i.test(value)) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  return `Set in ${value}`;
}

function buildPrompt(input: PromptGeneratorInput, promptIndex: number): string {
  const seed = batchSeed(input);
  const guideSeed = styleGuideSeed(input.workspace, input.product.themes);
  const directionOffset = VISUAL_DIRECTION_OFFSET[input.visualDirection];
  const dna = extractVisualDnaCues(input.visualDnaReferences);
  const photographyProfile = resolvePhotographyContext(input);
  const { frameIdx, camIdx, compIdx, lightIdx, sceneIdx } = decomposeIndex(
    promptIndex,
    input.creativeType,
    input.generationMode,
    seed,
  );

  const creativeFrame = CREATIVE_TYPE_FRAMES[input.creativeType][frameIdx];
  const subject = buildSubject(input);
  const compositionFallback =
    COMPOSITIONS[(compIdx + guideSeed + directionOffset) % COMPOSITIONS.length];
  const composition = resolvePhotographyComposition(
    photographyProfile,
    dna.composition,
    compositionFallback,
  );
  const cameraFallback =
    CAMERA_ANGLES[(camIdx + guideSeed + directionOffset) % CAMERA_ANGLES.length];
  const camera = buildPhotographyCameraPhrase(photographyProfile, cameraFallback);
  const lighting = buildAestheticLightingPhrase(
    dna.lighting,
    lightIdx,
    guideSeed,
    directionOffset,
  );
  const objectPhotography = buildObjectPhotographyPhrase(input);
  const materialRendering = buildMaterialRenderingPhrase(input);
  const environment = formatEnvironment(
    dna.background,
    SCENE_CONTEXTS[(sceneIdx + guideSeed + directionOffset) % SCENE_CONTEXTS.length],
  );
  const visibleMaterials = buildVisibleMaterials(input, dna.material);
  const palette = buildProductColorPhrase(input) || dna.color.trim();
  const finishes = buildProductFinishesPhrase(input);
  const avoid = buildAvoidPhrase(input);
  const productFidelity = input.productFidelity ?? DEFAULT_PRODUCT_FIDELITY;
  const sourceOfTruth = buildProductSourceOfTruthBlock({
    productName: input.product.name,
    productVisualDna: input.product.productVisualDna,
    productMemory: input.product.productMemory,
    productImages: input.product.productImages,
    productFidelity,
  });

  const sentences = [
    sourceOfTruth ? ensureSentence(sourceOfTruth) : "",
    ensureSentence(`${creativeFrame} of ${subject}`),
    ensureSentence(composition),
    ensureSentence(camera),
    ensureSentence(lighting),
    objectPhotography ? ensureSentence(objectPhotography) : "",
    materialRendering ? ensureSentence(materialRendering) : "",
    ensureSentence(environment),
    visibleMaterials ? ensureSentence(visibleMaterials) : "",
    finishes ? ensureSentence(finishes) : "",
    palette ? ensureSentence(palette) : "",
    input.notes.trim() ? ensureSentence(input.notes.trim()) : "",
    avoid ? ensureSentence(avoid) : "",
  ].filter(Boolean);

  let prompt = sentences.join(" ");

  if (countWords(prompt) < PROMPT_WORD_MIN) {
    const extras = [
      CAMERA_ANGLES[(camIdx + 1) % CAMERA_ANGLES.length],
      SCENE_CONTEXTS[(sceneIdx + 1) % SCENE_CONTEXTS.length],
      COMPOSITIONS[(compIdx + 1) % COMPOSITIONS.length],
    ]
      .map(ensureSentence)
      .filter(Boolean);

    for (const extra of extras) {
      if (countWords(prompt) >= PROMPT_WORD_MIN) break;
      prompt = `${prompt} ${extra}`.trim();
    }
  }

  return enforceWordRange(prompt);
}

function normalizeForDedup(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, " ").trim();
}

export function generatePrompts(input: PromptGeneratorInput): string[] {
  const count = input.outputCount;
  const prompts: string[] = [];
  const seen = new Set<string>();
  const preservationMode = isPreservationMode(input.productFidelity);
  const photographyMode = isPhotographyMode(input.productFidelity);
  const maxCombinations =
    preservationMode || photographyMode
      ? count * 4
      : maxUniqueCombinations(input.creativeType);

  let promptIndex = 0;
  let attemptIndex = 0;

  while (prompts.length < count && attemptIndex < maxCombinations * 2) {
    const prompt = preservationMode
      ? buildExactSceneVariation(input, promptIndex)
      : photographyMode
        ? buildPhotographyVariation(input, promptIndex)
        : buildPrompt(input, promptIndex);
    const key = normalizeForDedup(prompt);

    if (!seen.has(key)) {
      seen.add(key);
      prompts.push(prompt);
    }

    promptIndex++;
    attemptIndex++;
  }

  return prompts;
}
