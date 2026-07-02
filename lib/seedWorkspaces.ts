import type { MaterialCategory } from "@/lib/materialLighting";
import {
  EMPTY_PHOTOGRAPHY_PROFILE,
  type PhotographyProfile,
} from "@/lib/photographyProfile";
import type { ReferenceMaterialProfile } from "@/lib/referenceMaterialProfile";
import { createManualProductAnalysis } from "@/lib/productAnalysis";
import { EMPTY_EXACT_PRODUCT_ASSET } from "@/lib/exactProduct";
import type { ProductMemory } from "@/lib/productMemory";
import { EMPTY_PRODUCT_SURFACE_DNA } from "@/lib/productSurfaceDna";
import {
  normalizeProductVisualDna,
  type ProductVisualDna,
} from "@/lib/productVisualDna";
import {
  createAnalyzedVisualAnalysis,
  createManualVisualAnalysis,
} from "@/lib/visualDna";
import type { Workspace } from "@/lib/workspaceModel";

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

export const INITIAL_WORKSPACES: Workspace[] = [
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
