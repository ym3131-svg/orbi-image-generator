import type { SceneBehavior } from "@/lib/campaignGeneration";
import {
  deriveReferenceColorDnaFromPalette,
  formatReferencePaletteLabel,
  hasReferenceColorDna,
  type ReferenceColorDna,
} from "@/lib/referenceColorDna";

export type VariationColorPalette = {
  label: string;
  description: string;
  materials: string;
  isReferenceMatch: boolean;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeVariationColorPalette(
  value: unknown,
): VariationColorPalette | null {
  if (!value || typeof value !== "object") return null;

  const payload = value as Partial<VariationColorPalette>;
  const label = readString(payload.label);
  if (!label) return null;

  return {
    label,
    description: readString(payload.description),
    materials: readString(payload.materials),
    isReferenceMatch: payload.isReferenceMatch === true,
  };
}

export function normalizeVariationColorPalettes(
  value: unknown,
): VariationColorPalette[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const palettes: VariationColorPalette[] = [];

  for (const item of value) {
    const normalized = normalizeVariationColorPalette(item);
    if (!normalized) continue;
    const key = normalized.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    palettes.push(normalized);
  }

  return palettes;
}

type PaletteTemplate = Omit<VariationColorPalette, "isReferenceMatch">;

const WARM_ALTERNATES: PaletteTemplate[] = [
  {
    label: "Cream",
    description:
      "soft cream surfaces with warm ivory highlights and gentle shadow warmth",
    materials: "cream linen, ivory plaster, pale travertine",
  },
  {
    label: "Sand",
    description:
      "sun-washed sand tones with muted gold undertones and soft natural shadows",
    materials: "sandstone, raw linen, bleached wood",
  },
  {
    label: "Olive stone",
    description:
      "muted olive-gray stone with warm shadow tones and restrained green undertones",
    materials: "soapstone, olive linen, aged oak",
  },
  {
    label: "Warm brown",
    description:
      "rich warm brown environments with deep umber shadows and editorial restraint",
    materials: "walnut, leather, dark travertine",
  },
  {
    label: "Charcoal",
    description:
      "soft charcoal surfaces with warm gray undertones and controlled contrast",
    materials: "charcoal stone, dark linen, smoked glass",
  },
];

const COOL_ALTERNATES: PaletteTemplate[] = [
  {
    label: "Soft gray",
    description:
      "cool soft gray environments with balanced neutral shadows and clean highlights",
    materials: "concrete, brushed steel, pale marble",
  },
  {
    label: "Slate",
    description:
      "slate blue-gray surfaces with cool shadow depth and refined minimal contrast",
    materials: "slate, cool linen, matte ceramic",
  },
  {
    label: "Ice blue",
    description:
      "pale ice-blue environments with cool white highlights and crisp editorial clarity",
    materials: "frosted glass, pale marble, silver metal",
  },
  {
    label: "Mist",
    description:
      "misty blue-gray atmospheres with desaturated cool tones and soft depth",
    materials: "cool plaster, pale stone, brushed aluminum",
  },
  {
    label: "Graphite",
    description:
      "deep graphite environments with cool shadow structure and premium restraint",
    materials: "graphite stone, dark steel, smoked glass",
  },
];

const NEUTRAL_ALTERNATES: PaletteTemplate[] = [
  {
    label: "Stone",
    description:
      "neutral stone environments with balanced warm-cool shadows and natural texture",
    materials: "limestone, neutral linen, light oak",
  },
  {
    label: "Putty",
    description:
      "putty neutral surfaces with soft editorial contrast and understated warmth",
    materials: "putty plaster, natural canvas, pale wood",
  },
  {
    label: "Greige",
    description:
      "greige environments blending gray and beige with harmonious neutral grading",
    materials: "greige stone, woven linen, matte ceramic",
  },
  {
    label: "Soft white",
    description:
      "soft white environments with gentle neutral shadows and high-end minimalism",
    materials: "white plaster, pale marble, light ash wood",
  },
  {
    label: "Mushroom",
    description:
      "mushroom taupe environments with muted neutral depth and luxury restraint",
    materials: "taupe stone, wool, smoked oak",
  },
];

function referencePaletteFromColorDna(
  colorDna: ReferenceColorDna,
  fallbackPalette: string,
): VariationColorPalette {
  const label = formatReferencePaletteLabel(colorDna, fallbackPalette);
  const description =
    colorDna.dominantColors.trim() ||
    colorDna.moodLabel.trim() ||
    fallbackPalette.trim() ||
    label;
  const materials =
    colorDna.materialPalette.trim() ||
    "surfaces and props matching the reference mood";

  return {
    label,
    description,
    materials,
    isReferenceMatch: true,
  };
}

function alternateTemplatesForTemperature(
  temperature: string,
): PaletteTemplate[] {
  const lower = temperature.toLowerCase();
  if (lower.includes("warm")) return WARM_ALTERNATES;
  if (lower.includes("cool")) return COOL_ALTERNATES;
  return NEUTRAL_ALTERNATES;
}

export function buildVariationColorPalettesFromColorDna(input: {
  colorDna: ReferenceColorDna;
  fallbackPalette?: string;
}): VariationColorPalette[] {
  const { colorDna, fallbackPalette = "" } = input;
  const reference = referencePaletteFromColorDna(colorDna, fallbackPalette);
  const templates = alternateTemplatesForTemperature(colorDna.temperature);
  const referenceKey = reference.label.toLowerCase();

  const alternates = templates
    .filter((template) => template.label.toLowerCase() !== referenceKey)
    .slice(0, 4)
    .map((template) => ({
      ...template,
      isReferenceMatch: false,
    }));

  return [reference, ...alternates].slice(0, 5);
}

export function ensureVariationColorPalettes(input: {
  colorDna: ReferenceColorDna;
  fallbackPalette?: string;
  existing?: VariationColorPalette[];
}): VariationColorPalette[] {
  const normalizedExisting = normalizeVariationColorPalettes(input.existing);
  const reference = referencePaletteFromColorDna(
    input.colorDna,
    input.fallbackPalette ?? "",
  );

  if (normalizedExisting.length >= 3) {
    const hasReference = normalizedExisting.some(
      (palette) => palette.isReferenceMatch,
    );
    if (hasReference) return normalizedExisting.slice(0, 5);
    return [reference, ...normalizedExisting].slice(0, 5);
  }

  return buildVariationColorPalettesFromColorDna({
    colorDna: input.colorDna,
    fallbackPalette: input.fallbackPalette,
  });
}

export function resolveReferenceColorDna(input: {
  colorDna?: ReferenceColorDna | null;
  fallbackPalette?: string;
}): ReferenceColorDna {
  if (input.colorDna && hasReferenceColorDna(input.colorDna)) {
    return input.colorDna;
  }
  return deriveReferenceColorDnaFromPalette(input.fallbackPalette ?? "");
}

export function selectVariationPaletteForScene(
  sceneIndex: number,
  palettes: VariationColorPalette[],
): VariationColorPalette | null {
  if (palettes.length === 0) return null;

  const alternates = palettes.filter((palette) => !palette.isReferenceMatch);
  const pool = alternates.length > 0 ? alternates : palettes;
  return pool[sceneIndex % pool.length] ?? null;
}

export function validateVariationPalette(
  palette: VariationColorPalette,
  colorDna: ReferenceColorDna,
): "valid" | "invalid" {
  const combined = `${palette.label} ${palette.description}`.toLowerCase();
  if (/neon|electric|fluorescent|high saturation|vivid pink|hot pink/.test(combined)) {
    return "invalid";
  }

  const temperature = colorDna.temperature.toLowerCase();
  if (temperature.includes("warm") && /ice blue|cyan|electric blue/.test(combined)) {
    return "invalid";
  }
  if (temperature.includes("cool") && /terracotta|amber|gold orange/.test(combined)) {
    return "invalid";
  }

  return "valid";
}

export function buildVariationColorThemeMandatoryBlock(): string {
  return `The scene may use an alternative color palette that preserves the mood and aesthetic language of the references.

Allow:
- alternate materials
- alternate environmental colors
- alternate props

Maintain:
- luxury/editorial quality
- lighting realism
- color harmony

Do not use neon colors, high saturation, or unrelated color families.`;
}

export function buildSceneColorBehaviorBlock(input: {
  sceneBehavior: SceneBehavior;
  colorDna: ReferenceColorDna;
  fallbackPalette?: string;
  assignedPalette?: VariationColorPalette | null;
}): string {
  const referenceLabel = formatReferencePaletteLabel(
    input.colorDna,
    input.fallbackPalette ?? "",
  );

  if (input.sceneBehavior === "recreate") {
    return [
      "Color behavior: RECREATE.",
      `Preserve the exact reference background palette: ${referenceLabel}.`,
      "Match environmental colors, material tones, and grading from the references.",
    ].join("\n");
  }

  if (input.sceneBehavior === "inspired") {
    return [
      "Color behavior: INSPIRED.",
      `Preserve a similar palette to the references: ${referenceLabel}.`,
      "Environmental colors may shift slightly but must stay in the same color family and mood.",
    ].join("\n");
  }

  const assigned = input.assignedPalette;
  const familyLine = referenceLabel
    ? `Reference color family: ${referenceLabel} (${input.colorDna.temperature || "neutral"} tone, ${input.colorDna.saturation || "restrained"} saturation).`
    : "Preserve the reference color family and mood.";

  const assignedLines = assigned
    ? [
        "",
        `Scene color direction for this output: ${assigned.label}.`,
        assigned.description
          ? `- Palette: ${assigned.description}.`
          : "",
        assigned.materials
          ? `- Materials: ${assigned.materials}.`
          : "",
        "Use this environmental palette instead of copying the exact reference background colors.",
      ].filter(Boolean)
    : [
        "",
        "Use an alternate environmental palette within the same color family — not the exact reference background colors.",
      ];

  return [
    "Color behavior: VARIATIONS.",
    familyLine,
    "Preserve color family and mood. Allow alternate environmental palettes, materials, and props.",
    "Allowed shifts stay within the same luxury/editorial family (e.g. warm beige may become cream, sand, olive, brown, or charcoal).",
    "Not allowed: neon, high saturation, or unrelated palettes.",
    ...assignedLines,
  ].join("\n");
}

export function buildVariationColorFamilyBlock(
  colorDna: ReferenceColorDna,
  fallbackPalette?: string,
): string {
  if (!hasReferenceColorDna(colorDna) && !fallbackPalette?.trim()) return "";

  const lines = [
    "REFERENCE COLOR DNA (family and mood — not exact background copy for variations):",
  ];

  const label = formatReferencePaletteLabel(colorDna, fallbackPalette ?? "");
  if (label) lines.push(`- Mood: ${label}.`);
  if (colorDna.dominantColors.trim()) {
    lines.push(`- Dominant colors: ${colorDna.dominantColors.trim()}.`);
  }
  if (colorDna.secondaryColors.trim()) {
    lines.push(`- Secondary colors: ${colorDna.secondaryColors.trim()}.`);
  }
  if (colorDna.temperature.trim()) {
    lines.push(`- Temperature: ${colorDna.temperature.trim()}.`);
  }
  if (colorDna.saturation.trim()) {
    lines.push(`- Saturation: ${colorDna.saturation.trim()}.`);
  }
  if (colorDna.materialPalette.trim()) {
    lines.push(`- Material palette: ${colorDna.materialPalette.trim()}.`);
  }

  return lines.join("\n");
}
