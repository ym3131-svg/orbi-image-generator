import { ensureError } from "@/lib/ensureError";

export function formatReferenceBrandAnalysisWarning(error: unknown): string {
  const message = ensureError(error).message;
  const lower = message.toLowerCase();

  if (
    lower.includes("insufficient_quota") ||
    lower.includes("quota exceeded") ||
    lower.includes("exceeded your current quota") ||
    lower.includes("resource_exhausted")
  ) {
    return "⚠ Reference analysis unavailable.\nImages imported successfully.";
  }

  if (lower.includes("no api key") || lower.includes("not configured")) {
    return "⚠ Reference analysis unavailable.\nImages imported successfully.";
  }

  return "⚠ Reference analysis unavailable.\nImages imported successfully.";
}
