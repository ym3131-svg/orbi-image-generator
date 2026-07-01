export type ReferenceReflectionDna = {
  reflectionIntensity: string;
  reflectionSoftness: string;
  environmentalColor: string;
  highlightShape: string;
  metalContrast: string;
  surfaceGloss: string;
  ambientBounce: string;
  specularStrength: string;
};

export const EMPTY_REFERENCE_REFLECTION_DNA: ReferenceReflectionDna = {
  reflectionIntensity: "",
  reflectionSoftness: "",
  environmentalColor: "",
  highlightShape: "",
  metalContrast: "",
  surfaceGloss: "",
  ambientBounce: "",
  specularStrength: "",
};

export const REFERENCE_REFLECTION_DNA_FIELDS: {
  key: keyof ReferenceReflectionDna;
  label: string;
  promptLabel: string;
}[] = [
  {
    key: "reflectionIntensity",
    label: "Reflection",
    promptLabel: "Reflection intensity",
  },
  {
    key: "reflectionSoftness",
    label: "Softness",
    promptLabel: "Reflection softness",
  },
  {
    key: "environmentalColor",
    label: "Environmental color",
    promptLabel: "Environmental color",
  },
  {
    key: "highlightShape",
    label: "Highlights",
    promptLabel: "Highlight shape",
  },
  {
    key: "metalContrast",
    label: "Metal contrast",
    promptLabel: "Metal contrast",
  },
  {
    key: "surfaceGloss",
    label: "Surface gloss",
    promptLabel: "Surface gloss",
  },
  {
    key: "ambientBounce",
    label: "Ambient",
    promptLabel: "Ambient bounce",
  },
  {
    key: "specularStrength",
    label: "Specular",
    promptLabel: "Specular strength",
  },
];

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeReferenceReflectionDna(
  value: unknown,
): ReferenceReflectionDna {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<ReferenceReflectionDna>)
      : {};

  return {
    reflectionIntensity: readString(payload.reflectionIntensity),
    reflectionSoftness: readString(payload.reflectionSoftness),
    environmentalColor: readString(payload.environmentalColor),
    highlightShape: readString(payload.highlightShape),
    metalContrast: readString(payload.metalContrast),
    surfaceGloss: readString(payload.surfaceGloss),
    ambientBounce: readString(payload.ambientBounce),
    specularStrength: readString(payload.specularStrength),
  };
}

export function hasReferenceReflectionDna(
  dna: ReferenceReflectionDna | null | undefined,
): boolean {
  if (!dna) return false;
  return REFERENCE_REFLECTION_DNA_FIELDS.some((field) =>
    dna[field.key].trim(),
  );
}

export function formatReferenceReflectionDnaLines(
  dna: ReferenceReflectionDna,
): string[] {
  return REFERENCE_REFLECTION_DNA_FIELDS.filter((field) =>
    dna[field.key].trim(),
  ).map((field) => `${field.promptLabel}: ${dna[field.key].trim()}`);
}

export function formatReferenceReflectionSummary(
  dna: ReferenceReflectionDna,
): string {
  const softness = dna.reflectionSoftness.trim();
  const color = dna.environmentalColor.trim();
  if (softness && color) return `${softness} ${color.toLowerCase()}`;
  return softness || color || dna.reflectionIntensity.trim() || "—";
}

export function buildReferenceReflectionTransferPrompt(
  dna: ReferenceReflectionDna,
): string {
  const specifics = formatReferenceReflectionDnaLines(dna);
  const lines = [
    "REFLECTION TRANSFER (scene integration — product surface locked)",
    "",
    "Integrate the product into the scene lighting environment.",
    "",
    "Match on the scene only:",
    "- environmental reflections in the backdrop and surfaces",
    "- ambient color bounce in the environment",
    "- highlight softness in the scene lighting",
    "",
    "The product's gloss, specular character, gemstone appearance, pearl luster, and surface finish must remain exactly as shown in the supplied product images.",
    "",
    "Avoid:",
    "- changing product material finish to match references",
    "- borrowing reference gemstone, pearl, or metal appearance",
    "- studio-neutral product highlights that ignore the supplied product surface",
    "- flat or reinterpreted product surfaces",
    "",
    "The product and environment must appear photographed together — with the product surface locked to supplied images.",
  ];

  if (specifics.length > 0) {
    lines.push(
      "",
      "REFERENCE REFLECTION DNA:",
      ...specifics.map((line) => `- ${line}`),
    );
  }

  return lines.join("\n");
}

export function buildReferenceReflectionTransferPromptFallback(): string {
  return buildReferenceReflectionTransferPrompt(EMPTY_REFERENCE_REFLECTION_DNA);
}
