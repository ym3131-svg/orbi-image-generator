export type ReferenceLightingDna = {
  lightDirection: string;
  lightSoftness: string;
  colorTemperature: string;
  shadowStrength: string;
  contrast: string;
  exposure: string;
  reflectionStyle: string;
  depthOfField: string;
  highlightIntensity: string;
};

export const EMPTY_REFERENCE_LIGHTING_DNA: ReferenceLightingDna = {
  lightDirection: "",
  lightSoftness: "",
  colorTemperature: "",
  shadowStrength: "",
  contrast: "",
  exposure: "",
  reflectionStyle: "",
  depthOfField: "",
  highlightIntensity: "",
};

export const REFERENCE_LIGHTING_DNA_FIELDS: {
  key: keyof ReferenceLightingDna;
  label: string;
  promptLabel: string;
}[] = [
  { key: "lightDirection", label: "Direction", promptLabel: "Light direction" },
  { key: "lightSoftness", label: "Softness", promptLabel: "Light softness" },
  {
    key: "colorTemperature",
    label: "Temperature",
    promptLabel: "Color temperature",
  },
  { key: "shadowStrength", label: "Shadows", promptLabel: "Shadow strength" },
  { key: "contrast", label: "Contrast", promptLabel: "Contrast" },
  { key: "exposure", label: "Exposure", promptLabel: "Exposure" },
  {
    key: "reflectionStyle",
    label: "Reflections",
    promptLabel: "Reflection style",
  },
  { key: "depthOfField", label: "DOF", promptLabel: "Depth of field" },
  {
    key: "highlightIntensity",
    label: "Highlights",
    promptLabel: "Highlight intensity",
  },
];

export const PRODUCT_LIGHTING_LOCKED_ATTRIBUTES = [
  "geometry",
  "materials",
  "color",
  "texture",
  "distinguishing features",
] as const;

export const PRODUCT_LIGHTING_ADAPTABLE_ATTRIBUTES = [
  "shadows",
  "highlights",
  "reflections",
  "exposure",
  "white balance",
  "depth of field",
] as const;

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeReferenceLightingDna(
  value: unknown,
): ReferenceLightingDna {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<
          Record<keyof ReferenceLightingDna, unknown> & {
            shadowIntensity?: unknown;
            reflections?: unknown;
          }
        >)
      : {};

  return {
    lightDirection: readString(payload.lightDirection),
    lightSoftness: readString(payload.lightSoftness),
    colorTemperature: readString(payload.colorTemperature),
    shadowStrength:
      readString(payload.shadowStrength) ||
      readString(payload.shadowIntensity),
    contrast: readString(payload.contrast),
    exposure: readString(payload.exposure),
    reflectionStyle:
      readString(payload.reflectionStyle) || readString(payload.reflections),
    depthOfField: readString(payload.depthOfField),
    highlightIntensity: readString(payload.highlightIntensity),
  };
}

export function hasReferenceLightingDna(
  dna: ReferenceLightingDna | null | undefined,
): boolean {
  if (!dna) return false;
  return REFERENCE_LIGHTING_DNA_FIELDS.some((field) =>
    dna[field.key].trim(),
  );
}

export function formatReferenceLightingDnaLines(
  dna: ReferenceLightingDna,
): string[] {
  return REFERENCE_LIGHTING_DNA_FIELDS.filter((field) =>
    dna[field.key].trim(),
  ).map((field) => `${field.promptLabel}: ${dna[field.key].trim()}`);
}

export function buildProductLightingAttributeSplitPrompt(): string {
  return [
    "PRODUCT LIGHTING ATTRIBUTES:",
    "",
    "LOCKED (preserve from product images — do not change):",
    ...PRODUCT_LIGHTING_LOCKED_ATTRIBUTES.map((item) => `- ${item}`),
    "",
    "ADAPTABLE (match the reference scene — do not preserve studio lighting):",
    ...PRODUCT_LIGHTING_ADAPTABLE_ATTRIBUTES.map((item) => `- ${item}`),
    "",
    "Do not preserve original studio lighting from the product images. Adapt product shadows, highlights, reflections, exposure, white balance, and depth of field to the reference environment.",
  ].join("\n");
}

export function buildReferenceLightingTransferPrompt(
  dna: ReferenceLightingDna,
): string {
  const specifics = formatReferenceLightingDnaLines(dna);
  const lines = [
    "The supplied products must appear physically photographed inside the reference environment.",
    "",
    "Match:",
    "- lighting direction",
    "- shadow softness",
    "- color temperature",
    "- reflections",
    "- exposure",
    "- contrast",
    "- depth of field",
    "",
    "Adapt the product lighting to the scene.",
    "",
    "Avoid:",
    "- catalog lighting",
    "- isolated product lighting",
    "- neutral reflections",
    "- inconsistent shadows",
    "",
    "The product and the environment must appear photographed by the same camera, under the same lighting setup.",
    "",
    buildProductLightingAttributeSplitPrompt(),
  ];

  if (specifics.length > 0) {
    lines.push("", "REFERENCE LIGHTING DNA:", ...specifics.map((line) => `- ${line}`));
  }

  return lines.join("\n");
}

export function buildReferenceLightingTransferPromptFallback(): string {
  return buildReferenceLightingTransferPrompt(EMPTY_REFERENCE_LIGHTING_DNA);
}
