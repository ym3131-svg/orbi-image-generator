const DATA_IMAGE_PREFIX = "data:image";

export function normalizeDisplayImageSrc(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith(DATA_IMAGE_PREFIX)) {
    return trimmed;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
    const base64 = trimmed.replace(/\s+/g, "");
    return `data:image/png;base64,${base64}`;
  }

  return trimmed;
}

/** @deprecated Use normalizeDisplayImageSrc */
export const normalizeDisplayImageUrl = normalizeDisplayImageSrc;

export function isPlaceholderImageSrc(value: string | undefined | null): boolean {
  if (!value?.trim()) return false;
  return value.trim().startsWith("data:image/svg+xml");
}

export function isDisplayableImageSrc(value: string | undefined | null): boolean {
  if (!value?.trim()) return false;

  const normalized = normalizeDisplayImageSrc(value);
  if (isPlaceholderImageSrc(normalized)) return false;

  return (
    normalized.startsWith(`${DATA_IMAGE_PREFIX}/`) ||
    normalized.startsWith("http://") ||
    normalized.startsWith("https://")
  );
}

/** @deprecated Use isDisplayableImageSrc */
export const isDisplayableImageUrl = isDisplayableImageSrc;

export function summarizeImageSrc(value: string | undefined | null): string {
  if (!value?.trim()) return "(empty)";
  const normalized = normalizeDisplayImageSrc(value);
  if (normalized.startsWith(DATA_IMAGE_PREFIX)) {
    return `${normalized.slice(0, 32)}… (${normalized.length} chars)`;
  }
  return normalized.length > 120 ? `${normalized.slice(0, 120)}…` : normalized;
}

/** @deprecated Use summarizeImageSrc */
export const summarizeImageUrl = summarizeImageSrc;
