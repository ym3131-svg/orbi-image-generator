import { ensureError } from "@/lib/ensureError";

/** Supported Gemini model for vision + JSON analysis (product detection, Brand DNA, Reference DNA). */
export const DEFAULT_GEMINI_VISION_MODEL = "gemini-3.5-flash";

export function buildGeminiVisionGenerateContentUrl(
  apiKey: string,
  model: string = DEFAULT_GEMINI_VISION_MODEL,
): string {
  console.log("[gemini] model", model);
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
}

export function isVisionQuotaError(error: unknown): boolean {
  const message = ensureError(error).message.toLowerCase();

  return (
    message.includes("insufficient_quota") ||
    message.includes("quota exceeded") ||
    message.includes("exceeded your current quota") ||
    message.includes("rate limit") ||
    message.includes("resource_exhausted") ||
    message.includes("429")
  );
}

export function resolveOpenAiKey(clientKey?: string | null): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

export function resolveGeminiKey(clientKey?: string | null): string | null {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}
