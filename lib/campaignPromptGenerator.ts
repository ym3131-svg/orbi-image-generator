import {
  type CampaignGenerationSettings,
  type CampaignType,
} from "@/lib/campaignGeneration";
import type { ProductGroup } from "@/lib/productGroups";
import { buildLockedProductAttributes } from "@/lib/productPreservation";
import { hasProductMemory, type ProductImage } from "@/lib/productMemory";
import {
  hasReferenceDna,
  normalizeReferenceDna,
  type ReferenceDna,
} from "@/lib/referenceDna";
import {
  buildReferenceLightingTransferPrompt,
  buildReferenceLightingTransferPromptFallback,
  hasReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import {
  buildReferenceReflectionTransferPrompt,
  buildReferenceReflectionTransferPromptFallback,
  hasReferenceReflectionDna,
} from "@/lib/referenceReflectionDna";
import {
  buildProductSurfaceLockBlock,
} from "@/lib/productSurfaceLock";
import {
  buildReferenceCameraTransferPrompt,
  buildReferenceCameraTransferPromptFallback,
  hasReferenceCameraDna,
} from "@/lib/referenceCameraDna";
import {
  buildCampaignCorePrompt,
  buildCreativeReferenceFallbackBlock,
  buildFilteredReferenceDnaBlock,
  buildImageOrderDirectiveForStrategy,
  buildReferenceStrengthStrategyBlock,
  buildReferenceInfluenceBlock,
  buildSceneBehaviorStrategyBlock,
  buildVariationQualityMandatoryBlock,
  buildVariationProductLockBlock,
  logCampaignPromptStrategy,
  resolveCampaignPromptStrategy,
  wrapTransferBlockForStrategy,
  type CampaignPromptStrategy,
} from "@/lib/campaignPromptStrategy";
import {
  buildSceneColorBehaviorBlock,
  buildVariationColorFamilyBlock,
  buildVariationColorThemeMandatoryBlock,
  resolveReferenceColorDna,
  selectVariationPaletteForScene,
  type VariationColorPalette,
} from "@/lib/variationColorPalette";

export type CampaignPromptSlot = {
  prompt: string;
  groupId: string;
  groupLabel: string;
  sceneIndex: number;
  productImages: ProductImage[];
  preserveFeatures: string[];
  promptStrategy: CampaignPromptStrategy;
  variationColorPalette?: VariationColorPalette | null;
  referenceColorLabel?: string;
};

function buildReferenceLightingTransferBlock(input: {
  referenceDna: ReferenceDna | null;
  creativeReferenceCount: number;
  strategy: CampaignPromptStrategy;
}): string {
  let block = "";
  if (
    input.referenceDna &&
    hasReferenceLightingDna(input.referenceDna.lightingDna)
  ) {
    block = buildReferenceLightingTransferPrompt(input.referenceDna.lightingDna);
  } else if (
    input.creativeReferenceCount > 0 ||
    hasReferenceDna(input.referenceDna)
  ) {
    block = buildReferenceLightingTransferPromptFallback();
  }

  return wrapTransferBlockForStrategy(block, input.strategy, "lighting");
}

function buildReferenceReflectionTransferBlock(input: {
  referenceDna: ReferenceDna | null;
  creativeReferenceCount: number;
  strategy: CampaignPromptStrategy;
}): string {
  let block = "";
  if (
    input.referenceDna &&
    hasReferenceReflectionDna(input.referenceDna.reflectionDna)
  ) {
    block = buildReferenceReflectionTransferPrompt(
      input.referenceDna.reflectionDna,
    );
  } else if (
    input.creativeReferenceCount > 0 ||
    hasReferenceDna(input.referenceDna)
  ) {
    block = buildReferenceReflectionTransferPromptFallback();
  }

  return wrapTransferBlockForStrategy(block, input.strategy, "reflection");
}

function buildReferenceCameraTransferBlock(input: {
  referenceDna: ReferenceDna | null;
  creativeReferenceCount: number;
  strategy: CampaignPromptStrategy;
}): string {
  if (!input.strategy.includeCameraTransfer) return "";

  let block = "";
  if (input.referenceDna && hasReferenceCameraDna(input.referenceDna.cameraDna)) {
    block = buildReferenceCameraTransferPrompt(input.referenceDna.cameraDna);
  } else if (
    input.creativeReferenceCount > 0 ||
    hasReferenceDna(input.referenceDna)
  ) {
    block = buildReferenceCameraTransferPromptFallback();
  }

  return wrapTransferBlockForStrategy(block, input.strategy, "camera");
}

function collectLockedProductAttributes(group: ProductGroup): string[] {
  const locked = buildLockedProductAttributes(group.productVisualDna);
  const fromMemory =
    group.productMemory && hasProductMemory(group.productMemory)
      ? group.productMemory.preserveFeatures.slice(0, 10)
      : [];

  const features = [
    locked.proportions,
    locked.colors,
    locked.materials,
    locked.construction,
    group.productVisualDna?.finishes?.trim(),
    group.productVisualDna?.distinguishingFeatures?.trim(),
    ...fromMemory,
  ].filter(Boolean);

  return [...new Set(features.map((item) => String(item).trim()))].slice(0, 12);
}

function buildProductSurfaceBlock(group: ProductGroup): string {
  const surfaceDna = group.productVisualDna?.surfaceDna;
  const preserveFeatures =
    group.productMemory && hasProductMemory(group.productMemory)
      ? group.productMemory.preserveFeatures
      : [];

  return buildProductSurfaceLockBlock({
    productLabel: group.label,
    surfaceDna,
    preserveFeatures,
    finishes: group.productVisualDna?.finishes,
  });
}

function buildProductLockLines(group: ProductGroup): string {
  const locked = buildLockedProductAttributes(group.productVisualDna);
  const fromMemory =
    group.productMemory && hasProductMemory(group.productMemory)
      ? group.productMemory.preserveFeatures.slice(0, 8)
      : [];

  const features = [
    group.label,
    locked.proportions,
    locked.colors,
    locked.materials,
    locked.construction,
    group.productVisualDna?.distinguishingFeatures?.trim(),
    ...fromMemory,
  ].filter(Boolean);

  const unique = [...new Set(features.map((item) => String(item).trim()))].slice(
    0,
    10,
  );

  const header =
    "PRODUCT (WHAT — from supplied product images only). Replace reference products with this product. Preserve exact geometry, materials, color, texture, gloss, reflectivity, gemstone appearance, pearl luster, and surface finish from the supplied product images — never from creative references:";

  if (unique.length === 0) {
    return `${header}\nPhotograph "${group.label}" exactly as shown in the supplied product images.`;
  }

  return `${header}\nPhotograph "${group.label}" and preserve exactly:\n${unique.map((line) => `- ${line}`).join("\n")}`;
}

function buildProductReplacementBlock(creativeReferenceCount: number): string {
  if (creativeReferenceCount <= 0) return "";

  return `PRODUCT REPLACEMENT (MANDATORY)

The supplied product images represent the only product that may appear.

Any jewelry, watches, rings, necklaces, bracelets, accessories, or objects appearing in the reference images must be completely removed.

The reference images provide:
- composition
- lighting
- pose
- styling
- environment

The supplied product provides:
- geometry
- materials
- surface finish, gloss, and reflectivity
- gemstone and pearl appearance
- texture and construction
- exact manufactured appearance

Reference products must not appear in the final image.`;
}

function buildHowDirective(input: {
  referenceDna: ReferenceDna | null;
  creativeReferenceCount: number;
  styleMergePrompt: string;
  strategy: CampaignPromptStrategy;
}): string {
  const blocks: string[] = [];

  if (input.styleMergePrompt.trim()) {
    blocks.push(input.styleMergePrompt.trim());
  }

  if (hasReferenceDna(input.referenceDna)) {
    blocks.push(buildFilteredReferenceDnaBlock(input.referenceDna!, input.strategy));
  } else if (input.creativeReferenceCount > 0) {
    blocks.push(buildCreativeReferenceFallbackBlock(input.strategy));
  } else if (input.styleMergePrompt.trim()) {
    blocks.push(
      "Apply the merged brand aesthetic to lighting, composition, atmosphere, styling, and color grading.",
    );
  }

  const lightingBlock = buildReferenceLightingTransferBlock({
    referenceDna: input.referenceDna,
    creativeReferenceCount: input.creativeReferenceCount,
    strategy: input.strategy,
  });
  if (lightingBlock.trim()) {
    blocks.push(lightingBlock);
  }

  const reflectionBlock = buildReferenceReflectionTransferBlock({
    referenceDna: input.referenceDna,
    creativeReferenceCount: input.creativeReferenceCount,
    strategy: input.strategy,
  });
  if (reflectionBlock.trim()) {
    blocks.push(reflectionBlock);
  }

  const cameraBlock = buildReferenceCameraTransferBlock({
    referenceDna: input.referenceDna,
    creativeReferenceCount: input.creativeReferenceCount,
    strategy: input.strategy,
  });
  if (cameraBlock.trim()) {
    blocks.push(cameraBlock);
  }

  return blocks.join("\n\n");
}

function buildCampaignColorBlocks(input: {
  referenceDna: ReferenceDna | null;
  settings: CampaignGenerationSettings;
  strategy: CampaignPromptStrategy;
  sceneIndex: number;
}): {
  blocks: string[];
  variationColorPalette: VariationColorPalette | null;
  referenceColorLabel: string;
} {
  const colorDna = resolveReferenceColorDna({
    colorDna: input.referenceDna?.colorDna,
    fallbackPalette: input.referenceDna?.colorPalette ?? "",
  });
  const referenceColorLabel =
    colorDna.moodLabel ||
    colorDna.dominantColors ||
    input.referenceDna?.colorPalette?.trim() ||
    "";

  const palettes = input.referenceDna?.variationColorPalettes ?? [];
  const variationColorPalette =
    input.strategy.sceneBehavior === "variations" && palettes.length > 0
      ? selectVariationPaletteForScene(input.sceneIndex, palettes)
      : null;

  const blocks: string[] = [
    buildSceneColorBehaviorBlock({
      sceneBehavior: input.settings.sceneBehavior,
      colorDna,
      fallbackPalette: input.referenceDna?.colorPalette,
      assignedPalette: variationColorPalette,
    }),
  ];

  if (input.strategy.sceneBehavior === "variations") {
    blocks.push(buildVariationColorThemeMandatoryBlock());
    const familyBlock = buildVariationColorFamilyBlock(
      colorDna,
      input.referenceDna?.colorPalette,
    );
    if (familyBlock) blocks.push(familyBlock);
  }

  return {
    blocks: blocks.filter(Boolean),
    variationColorPalette,
    referenceColorLabel,
  };
}

function buildCampaignPrompt(input: {
  group: ProductGroup;
  sceneIndex: number;
  settings: CampaignGenerationSettings;
  campaignType: CampaignType;
  notes: string;
  referenceDna: ReferenceDna | null;
  productImageCount: number;
  creativeReferenceCount: number;
  styleMergePrompt: string;
  strategy: CampaignPromptStrategy;
}): {
  prompt: string;
  variationColorPalette: VariationColorPalette | null;
  referenceColorLabel: string;
} {
  const {
    group,
    sceneIndex,
    settings,
    campaignType,
    notes,
    referenceDna,
    productImageCount,
    creativeReferenceCount,
    styleMergePrompt,
    strategy,
  } = input;

  const colorBlocks = buildCampaignColorBlocks({
    referenceDna,
    settings,
    strategy,
    sceneIndex,
  });

  const campaignLine =
    campaignType === "collection-campaign"
      ? `Collection campaign image for ${group.label}.`
      : `Product campaign scene ${sceneIndex + 1} for ${group.label}.`;

  const productBlock =
    strategy.sceneBehavior === "variations"
      ? buildVariationProductLockBlock({
          productLabel: group.label,
          lockedAttributes: collectLockedProductAttributes(group),
        })
      : buildProductLockLines(group);

  const parts = [
    productBlock,
    buildProductReplacementBlock(creativeReferenceCount),
    buildCampaignCorePrompt(strategy),
    buildReferenceInfluenceBlock(strategy),
    buildImageOrderDirectiveForStrategy({
      productImageCount,
      creativeReferenceCount,
      strategy,
    }),
    campaignLine,
    buildProductSurfaceBlock(group),
    buildReferenceStrengthStrategyBlock(strategy),
    buildSceneBehaviorStrategyBlock(strategy, sceneIndex),
    strategy.sceneBehavior === "variations"
      ? buildVariationQualityMandatoryBlock()
      : "",
    ...colorBlocks.blocks,
    buildHowDirective({
      referenceDna,
      creativeReferenceCount,
      styleMergePrompt,
      strategy,
    }),
    notes.trim() ? `Additional direction: ${notes.trim()}.` : "",
  ].filter(Boolean);

  return {
    prompt: parts.join("\n\n"),
    variationColorPalette: colorBlocks.variationColorPalette,
    referenceColorLabel: colorBlocks.referenceColorLabel,
  };
}

export function generateCampaignPrompts(input: {
  campaignType: CampaignType;
  productGroups: ProductGroup[];
  settings: CampaignGenerationSettings;
  notes?: string;
  referenceDna?: ReferenceDna | null;
  productImageCount?: number;
  creativeReferenceCount?: number;
  styleMergePrompt?: string;
}): CampaignPromptSlot[] {
  const notes = input.notes?.trim() ?? input.settings.notes.trim();
  const referenceDna = input.referenceDna
    ? normalizeReferenceDna(input.referenceDna)
    : null;
  const creativeReferenceCount = input.creativeReferenceCount ?? 0;
  const styleMergePrompt = input.styleMergePrompt?.trim() ?? "";
  const strategy = resolveCampaignPromptStrategy(input.settings);
  logCampaignPromptStrategy(strategy);

  const slots: CampaignPromptSlot[] = [];

  for (const group of input.productGroups) {
    const rawCount = input.productImageCount ?? group.images.length;
    const productImageCount =
      creativeReferenceCount > 0 ? Math.min(2, rawCount) : rawCount;
    for (
      let sceneIndex = 0;
      sceneIndex < input.settings.outputsPerProduct;
      sceneIndex += 1
    ) {
      const built = buildCampaignPrompt({
        group,
        sceneIndex,
        settings: input.settings,
        campaignType: input.campaignType,
        notes,
        referenceDna,
        productImageCount,
        creativeReferenceCount,
        styleMergePrompt,
        strategy,
      });
      slots.push({
        groupId: group.id,
        groupLabel: group.label,
        sceneIndex,
        productImages: group.images,
        preserveFeatures:
          group.productMemory && hasProductMemory(group.productMemory)
            ? group.productMemory.preserveFeatures.slice(0, 8)
            : [],
        promptStrategy: strategy,
        prompt: built.prompt,
        variationColorPalette: built.variationColorPalette,
        referenceColorLabel: built.referenceColorLabel,
      });
    }
  }

  return slots;
}

export {
  resolveCampaignPromptStrategy,
  type CampaignPromptStrategy,
} from "@/lib/campaignPromptStrategy";
