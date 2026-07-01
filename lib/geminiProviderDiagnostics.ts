import type { ParsedProviderError } from "@/lib/providerErrors";
import { isQuotaError, isQuotaErrorMessage } from "@/lib/providerErrors";

export type GeminiQuotaStatus =
  | "available"
  | "quota_unavailable"
  | "error"
  | "unknown";

export type GeminiProviderDiagnostics = {
  modelName: string;
  projectId: string | null;
  billingStatus: string | null;
  quotaResponse: string | null;
  retryAfter: string | null;
  quotaStatus: GeminiQuotaStatus;
  rawResponse: string | null;
};

type GoogleErrorDetail = Record<string, unknown>;

export type GoogleErrorPayload = {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: GoogleErrorDetail[];
  };
};

function readRetryAfterHeader(retryAfter: string | null | undefined): string | null {
  const trimmed = retryAfter?.trim();
  return trimmed || null;
}

function extractProjectId(details: GoogleErrorDetail[] | undefined): string | null {
  if (!details?.length) return null;

  for (const detail of details) {
    const metadata = detail.metadata;
    if (!metadata || typeof metadata !== "object") continue;

    const consumer = (metadata as Record<string, unknown>).consumer;
    if (typeof consumer === "string") {
      const match = consumer.match(/projects\/([^/]+)/);
      if (match?.[1]) return match[1];
    }

    const project = (metadata as Record<string, unknown>).project;
    if (typeof project === "string" && project.trim()) {
      return project.trim();
    }
  }

  return null;
}

function inferBillingStatus(payload: GoogleErrorPayload, message: string): string | null {
  const lower = message.toLowerCase();
  const status = payload.error?.status?.trim() ?? "";

  if (
    lower.includes("billing") ||
    lower.includes("purchase") ||
    lower.includes("payment") ||
    status === "FAILED_PRECONDITION"
  ) {
    if (
      lower.includes("not enabled") ||
      lower.includes("disabled") ||
      lower.includes("enable billing")
    ) {
      return "Billing not enabled";
    }
    return "Billing issue detected";
  }

  for (const detail of payload.error?.details ?? []) {
    const reason = detail.reason;
    if (typeof reason === "string" && reason.toLowerCase().includes("billing")) {
      return "Billing issue detected";
    }
  }

  return null;
}

function buildQuotaResponseSummary(payload: GoogleErrorPayload): string | null {
  const error = payload.error;
  if (!error) return null;

  const parts = [
    error.status?.trim(),
    typeof error.code === "number" ? String(error.code) : null,
    error.message?.trim(),
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" · ") : null;
}

export function isGeminiQuotaUnavailable(
  message: string,
  payload?: GoogleErrorPayload,
): boolean {
  if (!isQuotaErrorMessage(message)) return false;

  const status = payload?.error?.status?.trim().toUpperCase();
  if (status === "RESOURCE_EXHAUSTED") return true;

  const lower = message.toLowerCase();
  if (lower.includes("quota exceeded")) return true;
  if (/limit:\s*0\b/i.test(message)) return true;

  return false;
}

export function buildGeminiProviderDiagnostics(input: {
  modelName: string;
  payload?: GoogleErrorPayload | null;
  rawResponse?: string | null;
  retryAfter?: string | null;
  httpStatus?: number;
}): GeminiProviderDiagnostics {
  const payload = input.payload ?? {};
  const message = payload.error?.message?.trim() ?? "";
  const quotaUnavailable = isGeminiQuotaUnavailable(
    message || input.rawResponse || "",
    payload,
  );

  const quotaStatus: GeminiQuotaStatus = quotaUnavailable
    ? "quota_unavailable"
    : message || input.rawResponse
      ? "error"
      : "available";

  return {
    modelName: input.modelName.trim(),
    projectId: extractProjectId(payload.error?.details),
    billingStatus: inferBillingStatus(payload, message),
    quotaResponse: buildQuotaResponseSummary(payload),
    retryAfter: readRetryAfterHeader(input.retryAfter),
    quotaStatus,
    rawResponse: input.rawResponse?.trim() || null,
  };
}

export function logGeminiProviderDiagnostics(
  diagnostics: GeminiProviderDiagnostics,
): void {
  console.log("[gemini-diagnostics]", {
    modelName: diagnostics.modelName,
    projectId: diagnostics.projectId,
    billingStatus: diagnostics.billingStatus,
    quotaResponse: diagnostics.quotaResponse,
    retryAfter: diagnostics.retryAfter,
    quotaStatus: diagnostics.quotaStatus,
  });
}

export function parseGeminiErrorPayload(raw: unknown): GoogleErrorPayload {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  return raw as GoogleErrorPayload;
}

export function stringifyGeminiPayload(payload: unknown): string {
  try {
    return JSON.stringify(payload, null, 2);
  } catch {
    return String(payload);
  }
}

export function geminiQuotaUserMessage(): string {
  return `${GEMINI_QUOTA_HEADLINE}\n\n${GEMINI_QUOTA_EXPLANATION}`;
}

export const GEMINI_QUOTA_HEADLINE =
  "Gemini API image generation is unavailable for this API key/project.";

export const GEMINI_QUOTA_EXPLANATION =
  "You may still be able to generate images in the Gemini web app, but ORBI uses the Gemini API, which has separate model access and quota.";

export const GEMINI_PROVIDER_SETTINGS_HELPER =
  "Gemini web app access and Gemini API access are separate. If this shows quota unavailable, check Google AI Studio API key, project quota, billing, and model access.";

export function geminiQuotaActions(): string[] {
  return [
    "Check Google AI Studio API key, project quota, billing, and model access",
    "Use OpenAI for image generation while Gemini API quota is unavailable",
    "Retry later",
  ];
}

export function geminiQuotaUserParagraphs(): string[] {
  return [GEMINI_QUOTA_HEADLINE, GEMINI_QUOTA_EXPLANATION];
}

export function geminiQuotaGalleryStatus(): string {
  return "Quota unavailable";
}

export function geminiQuotaHealthSummary(): string {
  return "🔴 Quota unavailable";
}

export function attachGeminiDiagnostics(
  parsed: ParsedProviderError,
  diagnostics: GeminiProviderDiagnostics,
): ParsedProviderError {
  return {
    ...parsed,
    geminiDiagnostics: diagnostics,
    rawMessage: diagnostics.rawResponse ?? parsed.rawMessage,
  };
}

export function isGeminiQuotaParsedError(parsed: ParsedProviderError): boolean {
  return parsed.provider === "gemini" && parsed.kind === "quota_exhausted";
}
