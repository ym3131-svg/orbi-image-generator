import type { VisualDnaReference } from "@/lib/visualDna";
import {
  formatMaterialLightingRule,
  type MaterialLightingRule,
  type ReferenceMaterialProfile,
} from "@/lib/referenceMaterialProfile";

export type MaterialCategory =
  | "metal"
  | "ceramic"
  | "glass"
  | "stone"
  | "textile"
  | "leather"
  | "wood"
  | "pearl";

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  "metal",
  "ceramic",
  "glass",
  "stone",
  "textile",
  "leather",
  "wood",
  "pearl",
];

export const MATERIAL_CATEGORY_LABELS: Record<MaterialCategory, string> = {
  metal: "Metal",
  ceramic: "Ceramic",
  glass: "Glass",
  stone: "Stone",
  textile: "Textile",
  leather: "Leather",
  wood: "Wood",
  pearl: "Pearl",
};

export const MATERIAL_LIGHTING_RULES: Record<MaterialCategory, string> = {
  metal:
    "Stronger reflections and higher contrast with crisp specular highlights, defined edge lighting, and polished surface read",
  ceramic:
    "Soft diffused light with gentle gradients to highlight smoothness, subtle glaze, and tactile matte-to-satin transitions",
  glass:
    "Controlled backlight and side highlights to reveal translucency, refraction, and clean specular caustics without blown highlights",
  stone:
    "Directional but soft light that reveals mineral grain, matte patina, and subtle tonal variation without flattening texture",
  textile:
    "Warm wrap-around diffused light that reveals weave and fiber texture without harsh specular hotspots or flat shadowless fill",
  leather:
    "Low-angle raking light with rich midtones to emphasize grain, suppleness, and natural sheen without plastic gloss",
  wood:
    "Warm side light that reveals grain direction, ring patterns, and organic surface variation with soft shadow depth",
  pearl:
    "Soft frontal key with delicate rim light to reveal iridescent luster, subtle color shift, and smooth spherical highlights",
};

const MATERIAL_KEYWORDS: Record<MaterialCategory, string[]> = {
  metal: [
    "metal",
    "metallic",
    "brass",
    "copper",
    "steel",
    "silver",
    "gold",
    "aluminum",
    "aluminium",
    "iron",
    "chrome",
    "stainless",
    "bronze",
    "pewter",
    "titanium",
    "nickel",
    "zinc",
    "oxidized",
    "patina metal",
  ],
  ceramic: [
    "ceramic",
    "ceramics",
    "porcelain",
    "stoneware",
    "pottery",
    "clay",
    "earthenware",
    "terracotta",
    "glaze",
    "glazed",
    "bisque",
    "faience",
  ],
  glass: [
    "glass",
    "crystal",
    "translucent",
    "transparent",
    "blown glass",
    "borosilicate",
    "acrylic glass",
    "frosted glass",
  ],
  stone: [
    "stone",
    "marble",
    "granite",
    "slate",
    "quartz",
    "mineral",
    "rock",
    "pebble",
    "gemstone",
    "agate",
    "jade",
    "obsidian",
    "river stone",
  ],
  textile: [
    "textile",
    "textiles",
    "fabric",
    "cotton",
    "linen",
    "silk",
    "wool",
    "thread",
    "weave",
    "woven",
    "knit",
    "knitted",
    "canvas",
    "hemp",
    "fiber",
    "fibre",
    "yarn",
    "felt",
    "cashmere",
    "velvet",
    "denim",
    "tassel",
  ],
  leather: [
    "leather",
    "suede",
    "nubuck",
    "hide",
    "calfskin",
    "patent leather",
  ],
  wood: [
    "wood",
    "wooden",
    "timber",
    "oak",
    "walnut",
    "sandalwood",
    "bamboo",
    "teak",
    "maple",
    "birch",
    "cedar",
    "grain",
  ],
  pearl: [
    "pearl",
    "pearls",
    "nacre",
    "mother of pearl",
    "mother-of-pearl",
  ],
};

const CATEGORY_PRIORITY: MaterialCategory[] = [...MATERIAL_CATEGORIES];

function normalizeMaterialText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function scoreMaterialCategory(text: string, category: MaterialCategory): number {
  let score = 0;

  for (const keyword of MATERIAL_KEYWORDS[category]) {
    if (text.includes(keyword)) {
      score += keyword.includes(" ") ? 2 : 1;
    }
  }

  return score;
}

export function detectMaterialCategories(text: string): MaterialCategory[] {
  const normalized = normalizeMaterialText(text);
  if (!normalized) return [];

  const scored = CATEGORY_PRIORITY.map((category) => ({
    category,
    score: scoreMaterialCategory(normalized, category),
  })).filter((entry) => entry.score > 0);

  scored.sort((a, b) => b.score - a.score);

  return scored.map((entry) => entry.category);
}

export function formatMaterialCategories(categories: MaterialCategory[]): string {
  if (categories.length === 0) return "";

  return categories
    .map((category) => MATERIAL_CATEGORY_LABELS[category])
    .join(", ");
}

export function buildMaterialLightingInstruction(
  category: MaterialCategory,
): string {
  return `${MATERIAL_CATEGORY_LABELS[category]}: ${MATERIAL_LIGHTING_RULES[category]}`;
}

export function buildMaterialLightingInstructions(
  categories: MaterialCategory[],
): string {
  const unique = [
    ...new Set(categories.filter((category) => MATERIAL_CATEGORIES.includes(category))),
  ];

  if (unique.length === 0) return "";

  const rules = unique.map(buildMaterialLightingInstruction).join("; ");
  return `Material-aware lighting tailored to ${formatMaterialCategories(unique)} — ${rules}`;
}

export function resolveProductMaterialCategories(input: {
  productVisualDnaMaterials?: string | null;
  productMaterials?: string | null;
  workspaceMaterials?: string | null;
  productVisualDnaCategory?: string | null;
  productVisualDnaFinishes?: string | null;
}): MaterialCategory[] {
  const combined = [
    input.productVisualDnaMaterials,
    input.productMaterials,
    input.workspaceMaterials,
    input.productVisualDnaCategory,
    input.productVisualDnaFinishes,
  ]
    .filter(Boolean)
    .join(", ");

  return detectMaterialCategories(combined);
}

function pickWeightedMaterialRule(
  references: VisualDnaReference[],
  category: MaterialCategory,
): MaterialLightingRule | null {
  const sorted = [...references].sort((a, b) => b.weight - a.weight);

  for (const reference of sorted) {
    const rule = reference.referenceMaterialProfile.materialLightingRules[category];
    if (rule && formatMaterialLightingRule(rule)) {
      return rule;
    }
  }

  return null;
}

function buildProfileRuleInstruction(
  category: MaterialCategory,
  rule: MaterialLightingRule,
): string {
  const formatted = formatMaterialLightingRule(rule);
  if (!formatted) {
    return buildMaterialLightingInstruction(category);
  }

  return `${MATERIAL_CATEGORY_LABELS[category]}: ${formatted}`;
}

export function buildMaterialProfileRendering(
  references: VisualDnaReference[],
  productCategories: MaterialCategory[],
): string {
  const categories =
    productCategories.length > 0
      ? productCategories
      : [
          ...new Set(
            references.flatMap(
              (reference) => reference.referenceMaterialProfile.detectedMaterials,
            ),
          ),
        ];

  if (categories.length === 0) return "";

  const instructions = categories.map((category) => {
    const profileRule = pickWeightedMaterialRule(references, category);
    if (profileRule) {
      return buildProfileRuleInstruction(category, profileRule);
    }
    return buildMaterialLightingInstruction(category);
  });

  return `Reference material profile — surface rendering and lighting for ${formatMaterialCategories(categories)}: ${instructions.join("; ")}`;
}

export function buildReferenceMaterialProfileSummary(
  profile: ReferenceMaterialProfile,
): string {
  const parts = [
    profile.objectTypes.length > 0 &&
      `Objects photographed: ${profile.objectTypes.slice(0, 6).join(", ")}`,
    profile.detectedMaterials.length > 0 &&
      `Materials: ${formatMaterialCategories(profile.detectedMaterials)}`,
  ].filter(Boolean);

  return parts.join(". ");
}

export function mergeLightingWithMaterialRules(
  baseLighting: string,
  materialLighting: string,
): string {
  const base = baseLighting.trim();
  const material = materialLighting.trim();

  if (!material) return base;
  if (!base) return material;

  return `${material}. Scene lighting baseline: ${base}`;
}
