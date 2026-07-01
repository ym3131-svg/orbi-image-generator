export type PhotographyProfile = {
  objectTypes: string[];
  photographyTechniques: string[];
  compositionStyle: string;
  cameraDistance: string;
  focalLengthStyle: string;
  depthOfFieldStyle: string;
  shadowStyle: string;
  analyzedAt: number | null;
};

export const EMPTY_PHOTOGRAPHY_PROFILE: PhotographyProfile = {
  objectTypes: [],
  photographyTechniques: [],
  compositionStyle: "",
  cameraDistance: "",
  focalLengthStyle: "",
  depthOfFieldStyle: "",
  shadowStyle: "",
  analyzedAt: null,
};

function normalizeStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/[,;\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

export function normalizePhotographyProfile(value: unknown): PhotographyProfile {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_PHOTOGRAPHY_PROFILE };
  }

  const profile = value as Partial<PhotographyProfile>;

  return {
    objectTypes: normalizeStringList(profile.objectTypes),
    photographyTechniques: normalizeStringList(profile.photographyTechniques),
    compositionStyle:
      typeof profile.compositionStyle === "string"
        ? profile.compositionStyle.trim()
        : "",
    cameraDistance:
      typeof profile.cameraDistance === "string"
        ? profile.cameraDistance.trim()
        : "",
    focalLengthStyle:
      typeof profile.focalLengthStyle === "string"
        ? profile.focalLengthStyle.trim()
        : "",
    depthOfFieldStyle:
      typeof profile.depthOfFieldStyle === "string"
        ? profile.depthOfFieldStyle.trim()
        : "",
    shadowStyle:
      typeof profile.shadowStyle === "string" ? profile.shadowStyle.trim() : "",
    analyzedAt:
      typeof profile.analyzedAt === "number" ? profile.analyzedAt : null,
  };
}

export function hasPhotographyProfile(
  profile: PhotographyProfile | null | undefined,
): boolean {
  if (!profile) return false;

  return (
    profile.objectTypes.length > 0 ||
    profile.photographyTechniques.length > 0 ||
    Boolean(profile.compositionStyle.trim()) ||
    Boolean(profile.cameraDistance.trim()) ||
    Boolean(profile.focalLengthStyle.trim()) ||
    Boolean(profile.depthOfFieldStyle.trim()) ||
    Boolean(profile.shadowStyle.trim())
  );
}

export function formatPhotographyProfileSummary(
  profile: PhotographyProfile,
): string {
  const parts = [
    profile.objectTypes.length > 0 &&
      `Objects: ${profile.objectTypes.slice(0, 5).join(", ")}`,
    profile.photographyTechniques.length > 0 &&
      `Techniques: ${profile.photographyTechniques.slice(0, 5).join(", ")}`,
    profile.compositionStyle.trim() &&
      `Composition: ${profile.compositionStyle.trim()}`,
    profile.cameraDistance.trim() &&
      `Camera distance: ${profile.cameraDistance.trim()}`,
    profile.focalLengthStyle.trim() &&
      `Focal length: ${profile.focalLengthStyle.trim()}`,
    profile.depthOfFieldStyle.trim() &&
      `Depth of field: ${profile.depthOfFieldStyle.trim()}`,
    profile.shadowStyle.trim() && `Shadows: ${profile.shadowStyle.trim()}`,
  ].filter(Boolean);

  return parts.join(". ");
}

function scoreObjectTypeMatch(productHints: string, objectTypes: string[]): number {
  const normalized = productHints.toLowerCase();
  if (!normalized || objectTypes.length === 0) return 0;

  let score = 0;

  for (const objectType of objectTypes) {
    const type = objectType.toLowerCase().trim();
    if (!type) continue;

    if (normalized.includes(type)) {
      score += 12;
      continue;
    }

    for (const word of type.split(/\s+/)) {
      if (word.length > 3 && normalized.includes(word)) {
        score += 6;
      }
    }
  }

  return score;
}

function formatPhotographyProfileCompact(
  profile: PhotographyProfile,
  brandName?: string,
): string {
  const parts = [
    profile.photographyTechniques.length > 0 &&
      profile.photographyTechniques.slice(0, 4).join(", "),
    profile.compositionStyle.trim(),
    profile.cameraDistance.trim() &&
      `camera ${profile.cameraDistance.trim()}`,
    profile.focalLengthStyle.trim(),
    profile.depthOfFieldStyle.trim() &&
      `DoF ${profile.depthOfFieldStyle.trim()}`,
    profile.shadowStyle.trim() && `shadows ${profile.shadowStyle.trim()}`,
  ].filter(Boolean);

  const body = parts.join(", ");
  return brandName ? `${brandName} — ${body}` : body;
}

export type ProductPhotographyContext = {
  name?: string | null;
  category?: string | null;
  materials?: string | null;
};

export function resolveProductPhotographyHints(
  context: ProductPhotographyContext,
): string {
  return [context.name, context.category, context.materials]
    .filter(Boolean)
    .join(" ")
    .trim();
}

export function buildObjectPhotographyProfilePrompt(
  references: Array<{
    brandName: string;
    weight: number;
    photographyProfile: PhotographyProfile;
  }>,
  productContext: ProductPhotographyContext,
): string {
  const hints = resolveProductPhotographyHints(productContext);
  const ranked = [...references]
    .filter((reference) => hasPhotographyProfile(reference.photographyProfile))
    .sort((a, b) => {
      const matchA = scoreObjectTypeMatch(
        hints,
        a.photographyProfile.objectTypes,
      );
      const matchB = scoreObjectTypeMatch(
        hints,
        b.photographyProfile.objectTypes,
      );
      if (matchB !== matchA) return matchB - matchA;
      return b.weight - a.weight;
    });

  if (ranked.length === 0) return "";

  const primary = ranked[0];
  const weightedParts = ranked.slice(0, 2).map((reference) => {
    const label =
      ranked.length > 1
        ? `${reference.weight}% ${reference.brandName}`
        : reference.brandName;
    return `${label} — ${formatPhotographyProfileCompact(reference.photographyProfile)}`;
  });

  const objectLabel =
    primary.photographyProfile.objectTypes.length > 0
      ? primary.photographyProfile.objectTypes.slice(0, 3).join(", ")
      : "product objects";

  return `Object photography profile for ${objectLabel}: ${weightedParts.join("; ")}`;
}

export function resolvePhotographyComposition(
  profile: PhotographyProfile | null | undefined,
  brandComposition: string,
  fallback: string,
): string {
  if (profile?.compositionStyle.trim()) {
    return profile.compositionStyle.trim();
  }
  return brandComposition.trim() || fallback;
}

export function buildPhotographyCameraPhrase(
  profile: PhotographyProfile | null | undefined,
  fallback: string,
): string {
  if (!profile || !hasPhotographyProfile(profile)) {
    return fallback;
  }

  const parts = [
    profile.cameraDistance.trim(),
    profile.focalLengthStyle.trim(),
    profile.depthOfFieldStyle.trim() &&
      `depth of field ${profile.depthOfFieldStyle.trim()}`,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : fallback;
}

export function pickBestPhotographyProfile<
  T extends { weight: number; photographyProfile: PhotographyProfile },
>(references: T[], productContext: ProductPhotographyContext): T | null {
  const hints = resolveProductPhotographyHints(productContext);
  const ranked = [...references]
    .filter((reference) => hasPhotographyProfile(reference.photographyProfile))
    .sort((a, b) => {
      const matchA = scoreObjectTypeMatch(
        hints,
        a.photographyProfile.objectTypes,
      );
      const matchB = scoreObjectTypeMatch(
        hints,
        b.photographyProfile.objectTypes,
      );
      if (matchB !== matchA) return matchB - matchA;
      return b.weight - a.weight;
    });

  return ranked[0] ?? null;
}
