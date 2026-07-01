import type {
  CampaignGenerationSettings,
  ReferenceStrengthLevel,
  SceneBehavior,
} from "@/lib/campaignGeneration";
import {
  formatReferenceDnaSummary,
  hasReferenceDna,
  referenceOccupancyTolerancePercent,
  type ReferenceDna,
} from "@/lib/referenceDna";

export type InfluenceTier = "low" | "medium" | "high";

export type ReferenceInfluenceWeights = {
  composition: number;
  camera: number;
  pose: number;
  lighting: number;
  styling: number;
  variation: number;
};

export type CampaignPromptStrategy = {
  sceneBehavior: SceneBehavior;
  referenceStrength: ReferenceStrengthLevel;
  referenceStrengthPercent: number;
  influenceWeights: ReferenceInfluenceWeights;
  compositionInfluence: InfluenceTier;
  lightingInfluence: InfluenceTier;
  stylingInfluence: InfluenceTier;
  variationFreedom: InfluenceTier;
  productPreservationWeight: number;
  compositionFreedomWeight: number;
  objectModificationWeight: number;
  includeCameraTransfer: boolean;
  includeReflectionTransfer: boolean;
  includeLightingTransfer: boolean;
  includeProductScale: boolean;
  includeCompositionDna: boolean;
  includeRecreateLanguage: boolean;
};

export const VARIATION_PRODUCT_PRESERVATION_WEIGHT = 100;
export const VARIATION_COMPOSITION_FREEDOM_WEIGHT = 90;
export const VARIATION_OBJECT_MODIFICATION_WEIGHT = 0;

export function referenceStrengthToPercent(
  level: ReferenceStrengthLevel,
): number {
  switch (level) {
    case "low":
      return 25;
    case "medium":
      return 50;
    case "high":
      return 75;
    case "very-high":
      return 100;
    default:
      return 50;
  }
}

export function influenceTierLabel(tier: InfluenceTier): string {
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

export function sceneBehaviorDisplayLabel(behavior: SceneBehavior): string {
  switch (behavior) {
    case "inspired":
      return "Inspired";
    case "recreate":
      return "Recreate";
    case "variations":
      return "Variations";
    default:
      return behavior;
  }
}

function weightTier(weight: number): InfluenceTier {
  if (weight <= 30) return "low";
  if (weight <= 60) return "medium";
  return "high";
}

export function resolveReferenceInfluenceWeights(input: {
  sceneBehavior: SceneBehavior;
  referenceStrengthPercent: number;
}): ReferenceInfluenceWeights {
  const t = input.referenceStrengthPercent / 100;

  if (input.sceneBehavior === "variations") {
    return {
      composition: Math.round(12 + t * 8),
      camera: Math.round(12 + t * 8),
      pose: Math.round(12 + t * 8),
      lighting: 90,
      styling: 90,
      variation: Math.round(85 + t * 10),
    };
  }

  if (input.sceneBehavior === "inspired") {
    return {
      composition: Math.round(10 + t * 40),
      camera: Math.round(10 + t * 40),
      pose: Math.round(10 + t * 40),
      lighting: Math.round(88 + t * 7),
      styling: Math.round(88 + t * 7),
      variation: Math.round(88 - t * 28),
    };
  }

  return {
    composition: Math.round(40 + t * 55),
    camera: Math.round(40 + t * 55),
    pose: Math.round(40 + t * 50),
    lighting: Math.round(70 + t * 25),
    styling: Math.round(70 + t * 25),
    variation: Math.round(50 - t * 45),
  };
}

function buildStrategyFromWeights(input: {
  sceneBehavior: SceneBehavior;
  referenceStrength: ReferenceStrengthLevel;
  referenceStrengthPercent: number;
  influenceWeights: ReferenceInfluenceWeights;
}): CampaignPromptStrategy {
  const { sceneBehavior, referenceStrength, referenceStrengthPercent } = input;
  const weights = input.influenceWeights;

  return {
    sceneBehavior,
    referenceStrength,
    referenceStrengthPercent,
    influenceWeights: weights,
    compositionInfluence: weightTier(weights.composition),
    lightingInfluence: weightTier(weights.lighting),
    stylingInfluence: weightTier(weights.styling),
    variationFreedom: weightTier(weights.variation),
    productPreservationWeight: 100,
    compositionFreedomWeight: weights.variation,
    objectModificationWeight: 0,
    includeCameraTransfer: weights.camera >= 45,
    includeReflectionTransfer:
      sceneBehavior === "variations"
        ? weights.composition >= 20
        : weights.composition >= 25,
    includeLightingTransfer: weights.lighting >= 40,
    includeProductScale: weights.composition >= 50,
    includeCompositionDna: weights.composition >= 40,
    includeRecreateLanguage:
      sceneBehavior === "recreate" && weights.composition >= 50,
  };
}

export function resolveCampaignPromptStrategy(
  settings: Pick<
    CampaignGenerationSettings,
    "referenceStrength" | "sceneBehavior"
  >,
): CampaignPromptStrategy {
  const referenceStrengthPercent = referenceStrengthToPercent(
    settings.referenceStrength,
  );
  const influenceWeights = resolveReferenceInfluenceWeights({
    sceneBehavior: settings.sceneBehavior,
    referenceStrengthPercent,
  });

  return buildStrategyFromWeights({
    sceneBehavior: settings.sceneBehavior,
    referenceStrength: settings.referenceStrength,
    referenceStrengthPercent,
    influenceWeights,
  });
}

export function logCampaignPromptStrategy(
  strategy: CampaignPromptStrategy,
): void {
  const weights = strategy.influenceWeights;
  console.log("[reference-influence]", {
    behavior: strategy.sceneBehavior,
    strength: strategy.referenceStrengthPercent,
    compositionWeight: weights.composition,
    cameraWeight: weights.camera,
    poseWeight: weights.pose,
    lightingWeight: weights.lighting,
    stylingWeight: weights.styling,
    variationWeight: weights.variation,
  });
  console.log("[variation]", {
    behavior: strategy.sceneBehavior,
    strength: strategy.referenceStrengthPercent,
    compositionInfluence: strategy.compositionInfluence,
    lightingInfluence: strategy.lightingInfluence,
    stylingInfluence: strategy.stylingInfluence,
    variationFreedom: strategy.variationFreedom,
    productPreservationWeight: strategy.productPreservationWeight,
    compositionFreedomWeight: strategy.compositionFreedomWeight,
    objectModificationWeight: strategy.objectModificationWeight,
    includeCompositionDna: strategy.includeCompositionDna,
    includeCameraTransfer: strategy.includeCameraTransfer,
  });
}

export function buildReferenceInfluenceBlock(
  strategy: CampaignPromptStrategy,
): string {
  const weights = strategy.influenceWeights;
  const preserveLines: string[] = [];
  const varyLines: string[] = [];

  if (weights.lighting >= 60) {
    preserveLines.push(
      `- lighting mood and quality (${weights.lighting}% reference influence)`,
    );
  }
  if (weights.styling >= 60) {
    preserveLines.push(
      `- styling, atmosphere, and editorial quality (${weights.styling}% reference influence)`,
    );
  }
  if (weights.styling >= 60) {
    preserveLines.push("- luxury / campaign photographic language");
  }

  if (weights.composition < 60) {
    varyLines.push(
      `- composition and scene layout (${100 - weights.composition}% creative freedom)`,
    );
  }
  if (weights.camera < 60) {
    varyLines.push(
      `- crop, camera angle, and camera distance (${100 - weights.camera}% creative freedom)`,
    );
  }
  if (weights.pose < 60) {
    varyLines.push(
      `- model position, hand pose, and body language (${100 - weights.pose}% creative freedom)`,
    );
    varyLines.push("- clothing, wardrobe styling, and accessorizing");
  }
  if (weights.variation >= 60) {
    varyLines.push(
      `- props, environment details, and product placement (${weights.variation}% variation freedom)`,
    );
  }

  const modeLabel =
    strategy.sceneBehavior === "recreate"
      ? "RECREATE"
      : strategy.sceneBehavior === "inspired"
        ? "INSPIRED"
        : "VARIATIONS";

  return [
    `REFERENCE INFLUENCE (${modeLabel} — ${strategy.referenceStrengthPercent}% strength):`,
    "",
    "Similarity weights:",
    `- composition: ${weights.composition}`,
    `- camera: ${weights.camera}`,
    `- pose: ${weights.pose}`,
    `- lighting: ${weights.lighting}`,
    `- styling: ${weights.styling}`,
    `- variation: ${weights.variation}`,
    "",
    preserveLines.length > 0
      ? ["Preserve from references:", ...preserveLines].join("\n")
      : "",
    varyLines.length > 0 ? ["Vary freely:", ...varyLines].join("\n") : "",
    weights.composition < 40
      ? "Do NOT copy reference framing, crop, camera setup, model pose, hand pose, clothing, or exact scene layout."
      : "",
    weights.composition >= 70
      ? "Match reference composition, crop, camera, and placement closely."
      : "",
    "Creative references guide photographic language — not pixel-level cloning unless similarity weights are high.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildVariationProductLockBlock(input: {
  productLabel: string;
  lockedAttributes: string[];
}): string {
  const attributeLines =
    input.lockedAttributes.length > 0
      ? input.lockedAttributes.map((line) => `- ${line}`).join("\n")
      : `- Photograph "${input.productLabel}" exactly as shown in the supplied product images.`;

  return `PRODUCT LOCK (absolute priority — overrides all variation instructions):

The supplied product images determine the exact physical object:
- exact geometry and silhouette
- exact proportions
- exact bead count, spacing, and assembly
- exact materials, texture, gloss, and reflectivity
- exact gemstone and pearl appearance
- exact surface finish and specular character
- exact construction and distinguishing features

Generation priority:
1. Product preservation (${VARIATION_PRODUCT_PRESERVATION_WEIGHT}%)
2. Material and surface preservation (${VARIATION_PRODUCT_PRESERVATION_WEIGHT}%)
3. Geometry preservation (${VARIATION_PRODUCT_PRESERVATION_WEIGHT}%)
4. Lighting realism (scene only)
5. Composition variation (${VARIATION_COMPOSITION_FREEDOM_WEIGHT}% freedom)

The AI may move the camera, crop, lighting, background, environment, props, and scene styling.
The AI may NOT redesign, simplify, reinterpret, restyle surfaces, or create alternate versions of the product.
Creative references must NOT change product materials, gloss, gemstone appearance, pearl luster, or texture.
Object modification allowance: ${VARIATION_OBJECT_MODIFICATION_WEIGHT}%.

Preserve exactly for "${input.productLabel}":
${attributeLines}

Variation means: the same physical product photographed differently — NOT a different version of the product.`;
}

export function buildCampaignCorePrompt(strategy: CampaignPromptStrategy): string {
  const productBlock = `The supplied product images determine WHAT to photograph:
shape, materials, texture, gloss, surface finish, reflectivity, gemstone and pearl appearance, colors, details, and dimensions.

The creative reference images determine HOW to photograph the scene — camera, composition, lighting, environment, and styling only.
Creative references must NOT determine product materials, gloss, texture, or surface finish.`;

  if (strategy.sceneBehavior === "variations") {
    return `${productBlock}

Use references for photographic style only — scene mood, lighting quality, environmental color family, styling level, and luxury/editorial feel.
Do NOT copy reference composition, crop, camera angle, props, environment layout, or product placement.
Do NOT apply reference material language to the product — references guide scene styling only.

Keep from references (scene only):
- overall mood
- lighting quality
- environmental color family
- scene styling level
- luxury / editorial feel
- photographic realism

Vary each output (scene and camera only):
- composition
- crop
- camera angle
- product placement in frame
- props
- scene layout
- environment details
- environmental color palette (within the same color family)

Never vary:
- product geometry, silhouette, or proportions
- bead count, spacing, assembly, or construction
- product materials, texture, gloss, or reflectivity

Always preserve:
- the exact physical product from supplied images
- believable physical placement
- realistic shadows
- consistent lighting
- coherent composition
- professional campaign aesthetic

Each image must feel like a distinct campaign photograph of the SAME product within the same visual language.
Replace reference products with the supplied products.
Do not copy products from the references.
Do not create a catalog shot.`;
  }

  if (strategy.sceneBehavior === "inspired") {
    const weights = strategy.influenceWeights;
    return `${productBlock}

Use references for mood, lighting, styling, atmosphere, and editorial quality (${weights.lighting}% lighting / ${weights.styling}% styling influence).
Composition, crop, camera, model pose, hand pose, and clothing may change freely (${weights.variation}% variation freedom — composition similarity only ${weights.composition}%).
Stay in the same visual language without cloning the reference layout.
Replace reference products with the supplied products.
Do not copy products from the references.
Do not create a catalog shot.`;
  }

  return `${productBlock}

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
}

export function buildReferenceStrengthStrategyBlock(
  strategy: CampaignPromptStrategy,
): string {
  const weights = strategy.influenceWeights;
  const lines = [
    `Reference strength: ${strategy.referenceStrengthPercent}%.`,
    `Composition similarity: ${weights.composition}%.`,
    `Camera similarity: ${weights.camera}%.`,
    `Pose similarity: ${weights.pose}%.`,
    `Lighting influence: ${weights.lighting}%.`,
    `Styling influence: ${weights.styling}%.`,
    `Variation freedom: ${weights.variation}%.`,
  ];

  if (strategy.sceneBehavior === "variations") {
    lines.push(
      "Reference strength controls composition similarity only — product geometry, materials, and construction are locked at 100%.",
    );
  }

  if (
    strategy.sceneBehavior === "inspired" &&
    weights.composition < 40
  ) {
    lines.push(
      "Low composition similarity — do not recreate reference framing, pose, clothing, or crop.",
    );
  }

  return lines.join(" ");
}

export function buildVariationQualityMandatoryBlock(): string {
  return `Create a new campaign composition inspired by the references, but do not directly copy the reference layout.

The final image must look like a real professional product photograph of the SAME physical product.

Maintain:
- exact product geometry, proportions, construction, materials, and texture
- coherent composition
- realistic lighting
- consistent shadows
- believable product grounding
- natural camera perspective
- high-end editorial styling
- commercial usability

Avoid:
- plain catalog backgrounds
- random props
- floating products
- inconsistent lighting
- artificial AI render look
- awkward crop or scale
- altered bead count, spacing, assembly, silhouette, or surface finish
- any product redesign or reinterpretation`;
}

export function buildSceneBehaviorStrategyBlock(
  strategy: CampaignPromptStrategy,
  sceneIndex: number,
): string {
  switch (strategy.sceneBehavior) {
    case "recreate":
      return [
        "Scene behavior: RECREATE.",
        "Match the reference scene:",
        "- same composition",
        "- same crop",
        "- same camera distance and angle",
        "- same product placement and scale in frame",
        "- same environment layout",
      ].join("\n");
    case "inspired": {
      const weights = strategy.influenceWeights;
      const lines = [
        "Scene behavior: INSPIRED BY REFERENCES.",
        `Preserve reference mood, lighting, styling, atmosphere, and editorial quality (~${weights.lighting}% lighting / ~${weights.styling}% styling).`,
      ];

      if (weights.composition < 40 || weights.pose < 40) {
        lines.push(
          "Do NOT copy reference composition, crop, camera angle, model position, hand pose, clothing, or exact scene layout.",
          "Actively vary:",
          "- model position and body language",
          "- hand pose and gesture",
          "- clothing and wardrobe styling",
          "- crop and framing",
          "- camera angle and distance",
          "- composition and scene layout",
          "- props and environment details",
        );
      } else {
        lines.push(
          "Allow moderate variation in composition, crop, camera angle, props, environment, and product placement.",
          "Do not clone the reference layout exactly.",
        );
      }

      return lines.join("\n");
    }
    case "variations":
      return [
        `Scene behavior: GENERATE VARIATIONS (scene ${sceneIndex + 1}).`,
        "The product is locked — photograph the same physical object differently.",
        "Preserve from references (scene styling only):",
        "- overall mood",
        "- lighting quality",
        "- environmental color family",
        "- scene styling level",
        "- luxury / editorial feel",
        "- photographic realism",
        "",
        "Actively vary this output (camera and scene only):",
        "- composition",
        "- crop",
        "- camera angle",
        "- product placement in frame",
        "- props",
        "- scene layout",
        "- environment details",
        "- environmental color palette (within the same color family)",
        "",
        "Never vary: geometry, silhouette, proportions, bead count, construction, materials, texture, gloss, reflectivity, spacing, or assembly.",
        "Do NOT recreate the reference framing, crop, or camera setup.",
        "Do NOT produce random scenes, unrealistic lighting, awkward composition, floating products, inconsistent shadows, catalog shots, or low-quality AI renders.",
        "This output must be visually distinct from the references and from other variations.",
      ].join("\n");
    default:
      return "";
  }
}

function buildProductScaleDirective(dna: ReferenceDna): string {
  const occupancy = dna.referenceProductOccupancy;
  if (occupancy <= 0) {
    return "Keep the product at the same relative scale as in the creative references — small in frame if the references show small products.";
  }

  const tolerance = referenceOccupancyTolerancePercent(occupancy);
  const min = Math.max(1, occupancy - tolerance);
  const max = Math.min(95, occupancy + tolerance);

  return `Product scale requirement: the supplied product must occupy approximately ${occupancy}% of the frame (${min}–${max}% acceptable). Do not fill the frame with the product. Match the reference product size in frame.`;
}

export function buildFilteredReferenceDnaBlock(
  dna: ReferenceDna,
  strategy: CampaignPromptStrategy,
): string {
  if (!hasReferenceDna(dna)) return "";

  const weights = strategy.influenceWeights;
  const lines: string[] = [];

  if (strategy.includeCompositionDna) {
    if (dna.lighting.trim()) lines.push(`Lighting: ${dna.lighting.trim()}.`);
    if (dna.composition.trim()) {
      lines.push(`Composition: ${dna.composition.trim()}.`);
    }
    if (dna.cameraDistance.trim()) {
      lines.push(`Camera: ${dna.cameraDistance.trim()}.`);
    }
    if (dna.referenceProductOccupancy > 0) {
      lines.push(
        `Product scale: ${dna.referenceProductOccupancy}% of frame.`,
      );
    }
    if (dna.environment.trim()) {
      lines.push(`Environment: ${dna.environment.trim()}.`);
    }
    if (dna.depthOfField.trim()) {
      lines.push(`Depth: ${dna.depthOfField.trim()}.`);
    }
    if (dna.styling.trim()) lines.push(`Styling: ${dna.styling.trim()}.`);
    if (dna.colorPalette.trim()) {
      lines.push(`Color palette: ${dna.colorPalette.trim()}.`);
    }
    if (dna.propUsage.trim()) lines.push(`Props: ${dna.propUsage.trim()}.`);
  } else {
    if (dna.lighting.trim()) lines.push(`Lighting: ${dna.lighting.trim()}.`);
    if (dna.styling.trim()) lines.push(`Styling: ${dna.styling.trim()}.`);
    if (dna.environment.trim()) {
      lines.push(
        weights.composition < 40
          ? `Environmental mood (not exact layout): ${dna.environment.trim()}.`
          : `Environment: ${dna.environment.trim()}.`,
      );
    }
    if (
      strategy.sceneBehavior !== "variations" &&
      dna.colorPalette.trim()
    ) {
      lines.push(`Color palette: ${dna.colorPalette.trim()}.`);
    }
  }

  if (lines.length === 0) {
    const summary = formatReferenceDnaSummary(dna).filter((line) => {
      if (weights.composition >= 40) return true;
      const lower = line.toLowerCase();
      return (
        !lower.startsWith("composition:") &&
        !lower.startsWith("camera:") &&
        !lower.startsWith("product scale:") &&
        !lower.startsWith("depth:") &&
        !lower.startsWith("props:")
      );
    });
    if (summary.length === 0) return "";
    return [
      "REFERENCE DNA (style cues from creative references):",
      ...summary.map((line) => `- ${line}`),
    ].join("\n");
  }

  const blocks = [
    strategy.includeCompositionDna
      ? "REFERENCE DNA (HOW — from creative references):"
      : "REFERENCE DNA (style cues only — lighting, styling, atmosphere, color):",
    ...lines.map((line) => `- ${line}`),
  ];

  if (strategy.includeProductScale) {
    blocks.push(buildProductScaleDirective(dna));
  }

  return blocks.join("\n");
}

export function buildCreativeReferenceFallbackBlock(
  strategy: CampaignPromptStrategy,
): string {
  if (strategy.sceneBehavior === "variations") {
    return "Use creative reference images for lighting mood, styling, atmosphere, and color family — not for copying exact background colors, composition, crop, camera angle, or product placement.";
  }

  if (strategy.sceneBehavior === "inspired") {
    const weights = strategy.influenceWeights;
    if (weights.composition < 40) {
      return "Use creative reference images for mood, lighting, styling, atmosphere, and editorial quality only. Do NOT copy reference composition, crop, camera angle, model pose, hand pose, clothing, or exact scene layout.";
    }
    return "Use creative reference images for mood, lighting, styling, atmosphere, and color palette. Adapt composition and scene setup with creative freedom.";
  }

  return "Follow the creative reference images for composition, camera distance, lighting, environment, styling, and product scale in frame.";
}

export function wrapTransferBlockForStrategy(
  block: string,
  strategy: CampaignPromptStrategy,
  kind: "lighting" | "reflection" | "camera",
): string {
  if (!block.trim()) return "";

  const weights = strategy.influenceWeights;

  if (strategy.sceneBehavior === "variations") {
    if (kind === "camera") return "";
    const prefix =
      kind === "lighting"
        ? "Match reference lighting mood and quality only — do not copy reference composition or placement. Do not alter product geometry, materials, gloss, texture, or surface finish."
        : "Scene integration only — preserve exact product gloss, texture, gemstone appearance, pearl luster, and specular character from supplied product images. Do not copy reference product materials or surface finish.";
    return `${prefix}\n\n${block}`;
  }

  if (kind === "lighting") {
    if (!strategy.includeLightingTransfer) return "";
    const lightingPrefix =
      weights.composition < 40
        ? `Match reference lighting mood, color temperature, and editorial quality only (~${weights.lighting}% influence). Do NOT match reference depth of field, crop, framing, pose, or camera angle. Do not alter product materials, gloss, texture, or surface finish.`
        : strategy.sceneBehavior === "inspired"
          ? `Match scene lighting mood (~${weights.lighting}% influence) — do not alter product materials, gloss, texture, or surface finish.`
          : "Match scene lighting mood only — do not alter product materials, gloss, texture, or surface finish.";
    return `${lightingPrefix}\n\n${block}`;
  }

  if (kind === "reflection") {
    if (!strategy.includeReflectionTransfer) return "";
    const reflectionPrefix =
      weights.composition < 40
        ? "Scene integration only — preserve product surface identity from supplied product images. Do not copy reference pose, clothing, crop, or layout."
        : "Apply to scene lighting integration only — product surface identity comes exclusively from supplied product images, not references.";
    return `${reflectionPrefix}\n\n${block}`;
  }

  if (kind === "camera") {
    if (!strategy.includeCameraTransfer || weights.camera < 45) return "";
    if (strategy.sceneBehavior === "inspired") {
      return `Apply reference camera language loosely (${weights.camera}% similarity — allow crop, angle, and framing variation).\n\n${block}`;
    }
  }

  return block;
}

export function buildImageOrderDirectiveForStrategy(input: {
  productImageCount: number;
  creativeReferenceCount: number;
  strategy: CampaignPromptStrategy;
}): string {
  const { productImageCount, creativeReferenceCount, strategy } = input;
  if (productImageCount <= 0 && creativeReferenceCount <= 0) return "";

  const parts: string[] = ["IMAGE INPUT ORDER:"];
  if (productImageCount > 0) {
    parts.push(
      `- Images 1–${productImageCount}: PRODUCT images (WHAT). Sole authority for product identity, shape, materials, gloss, texture, surface finish, colors, and details.`,
    );
  }
  if (creativeReferenceCount > 0) {
    const start = productImageCount + 1;
    const end = productImageCount + creativeReferenceCount;
    const referenceUse =
      strategy.sceneBehavior === "variations"
        ? "lighting, styling, atmosphere, and color family — NOT exact background colors, composition, crop, camera angle, or placement"
        : strategy.sceneBehavior === "inspired"
          ? strategy.influenceWeights.composition < 40
            ? "lighting mood, styling, atmosphere, and editorial quality — NOT composition, crop, camera angle, model pose, hand pose, clothing, or exact layout"
            : "mood, lighting, styling, atmosphere, and color palette — adapt composition freely"
          : "composition, camera, lighting, environment, styling, and scale";
    parts.push(
      `- Images ${start}–${end}: CREATIVE REFERENCE images (HOW). Use for ${referenceUse}. Ignore and remove any products shown in these images — replace them with the supplied product only.`,
    );
  }
  return parts.join("\n");
}
