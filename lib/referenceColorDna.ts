export type ReferenceColorDna = {
  dominantColors: string;
  secondaryColors: string;
  temperature: string;
  saturation: string;
  materialPalette: string;
  moodLabel: string;
};

export const EMPTY_REFERENCE_COLOR_DNA: ReferenceColorDna = {
  dominantColors: "",
  secondaryColors: "",
  temperature: "",
  saturation: "",
  materialPalette: "",
  moodLabel: "",
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeReferenceColorDna(value: unknown): ReferenceColorDna {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<Record<keyof ReferenceColorDna, unknown>>)
      : {};

  return {
    dominantColors: readString(payload.dominantColors),
    secondaryColors: readString(payload.secondaryColors),
    temperature: readString(payload.temperature),
    saturation: readString(payload.saturation),
    materialPalette: readString(payload.materialPalette),
    moodLabel: readString(payload.moodLabel),
  };
}

export function hasReferenceColorDna(
  dna: ReferenceColorDna | null | undefined,
): boolean {
  if (!dna) return false;
  return (
    dna.dominantColors.length > 0 ||
    dna.moodLabel.length > 0 ||
    dna.temperature.length > 0
  );
}

export function formatReferencePaletteLabel(
  colorDna: ReferenceColorDna,
  fallbackPalette = "",
): string {
  if (colorDna.moodLabel.trim()) return colorDna.moodLabel.trim();
  if (colorDna.dominantColors.trim()) {
    return colorDna.dominantColors.trim();
  }
  return fallbackPalette.trim();
}

export function deriveReferenceColorDnaFromPalette(
  colorPalette: string,
): ReferenceColorDna {
  const palette = colorPalette.trim();
  if (!palette) return { ...EMPTY_REFERENCE_COLOR_DNA };

  const lower = palette.toLowerCase();
  let temperature = "neutral";
  if (
    /warm|beige|cream|sand|gold|amber|terracotta|brown|taupe|olive/.test(lower)
  ) {
    temperature = "warm";
  } else if (/cool|blue|gray|grey|slate|silver|ice|mint|teal/.test(lower)) {
    temperature = "cool";
  }

  let saturation = "low to medium";
  if (/neon|vivid|saturated|bright|electric|high saturation/.test(lower)) {
    saturation = "high";
  } else if (/muted|desaturated|soft|subtle|low/.test(lower)) {
    saturation = "low";
  }

  return {
    dominantColors: palette,
    secondaryColors: "",
    temperature,
    saturation,
    materialPalette: "",
    moodLabel: palette.split(/[,;]/)[0]?.trim() || palette,
  };
}

export function formatReferenceColorDnaSummary(
  colorDna: ReferenceColorDna,
): string[] {
  const lines: string[] = [];
  if (colorDna.dominantColors.trim()) {
    lines.push(`Dominant: ${colorDna.dominantColors.trim()}`);
  }
  if (colorDna.secondaryColors.trim()) {
    lines.push(`Secondary: ${colorDna.secondaryColors.trim()}`);
  }
  if (colorDna.temperature.trim()) {
    lines.push(`Temperature: ${colorDna.temperature.trim()}`);
  }
  if (colorDna.saturation.trim()) {
    lines.push(`Saturation: ${colorDna.saturation.trim()}`);
  }
  if (colorDna.materialPalette.trim()) {
    lines.push(`Materials: ${colorDna.materialPalette.trim()}`);
  }
  return lines;
}
