import type { ProviderName } from "@/lib/providers/types";
import { ensureError } from "@/lib/ensureError";
import type { GeminiProviderDiagnostics } from "@/lib/geminiProviderDiagnostics";
import {
  attachGeminiDiagnostics,
  buildGeminiProviderDiagnostics,
  geminiQuotaActions,
  geminiQuotaGalleryStatus,
  geminiQuotaHealthSummary,
  geminiQuotaUserMessage,
  isGeminiQuotaUnavailable,
  logGeminiProviderDiagnostics,
  parseGeminiErrorPayload,
  stringifyGeminiPayload,
  type GoogleErrorPayload,
} from "@/lib/geminiProviderDiagnostics";

export type ProviderErrorKind = "quota_exhausted" | "unknown";

export type ParsedProviderError = {
  kind: ProviderErrorKind;
  provider: ProviderName;
  userMessage: string;
  galleryStatus: string;
  healthSummary: string;
  actions: string[];
  rawMessage: string;
  geminiDiagnostics?: GeminiProviderDiagnostics;
};

export type JobImageProviderError = {
  kind: ProviderErrorKind;
  statusLabel: string;
  userMessage: string;
  healthSummary: string;
  actions: string[];
  rawMessage: string;
};

export type GenerationErrorResponse = {
  error?: string;
  code?: string;
  provider?: ProviderName;
  galleryStatus?: string;
  rawError?: string;
  geminiModelName?: string;
};

function providerDisplayName(provider: ProviderName): string {
  return provider === "openai" ? "OpenAI" : "Gemini";
}

export function isQuotaErrorMessage(message: string): boolean {
  const normalized = message.trim();
  if (!normalized) return false;

  const lower = normalized.toLowerCase();

  return (
    lower.includes("resource_exhausted") ||
    lower.includes("quota exceeded") ||
    lower.includes("exceeded your current quota") ||
    lower.includes("quota has been exceeded") ||
    /limit:\s*0\b/i.test(normalized) ||
    /\blimit\s*0\b/i.test(lower)
  );
}

export function isQuotaHttpStatus(statusCode?: number): boolean {
  return statusCode === 429;
}

export function isQuotaError(
  message: string,
  statusCode?: number,
): boolean {
  return isQuotaHttpStatus(statusCode) || isQuotaErrorMessage(message);
}

function openAiQuotaActions(): string[] {
  return ["Check billing", "Check OpenAI usage limits", "Retry later"];
}

function truncateGenericError(message: string, maxLength = 140): string {
  const trimmed = message.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength).trim()}…`;
}

export function parseProviderError(
  provider: ProviderName,
  rawMessage: string,
  statusCode?: number,
  options?: {
    geminiPayload?: GoogleErrorPayload;
    geminiModelName?: string;
    geminiRetryAfter?: string | null;
    geminiRawResponse?: string;
  },
): ParsedProviderError {
  const raw = rawMessage.trim() || "Image generation failed.";
  const quota = isQuotaError(raw, statusCode);

  if (quota && provider === "gemini") {
    const payload =
      options?.geminiPayload ??
      parseGeminiErrorPayload(safeJsonParse(options?.geminiRawResponse));
    const diagnostics = buildGeminiProviderDiagnostics({
      modelName: options?.geminiModelName?.trim() || "unknown",
      payload,
      rawResponse: options?.geminiRawResponse ?? raw,
      retryAfter: options?.geminiRetryAfter,
      httpStatus: statusCode,
    });

    if (
      isGeminiQuotaUnavailable(
        payload.error?.message?.trim() || raw,
        payload,
      )
    ) {
      logGeminiProviderDiagnostics(diagnostics);
    }

    return attachGeminiDiagnostics(
      {
        kind: "quota_exhausted",
        provider,
        userMessage: geminiQuotaUserMessage(),
        galleryStatus: geminiQuotaGalleryStatus(),
        healthSummary: geminiQuotaHealthSummary(),
        actions: geminiQuotaActions(),
        rawMessage: options?.geminiRawResponse?.trim() || raw,
      },
      diagnostics,
    );
  }

  if (quota && provider === "openai") {
    return {
      kind: "quota_exhausted",
      provider,
      userMessage: "OpenAI image quota exceeded.",
      galleryStatus: "Quota exceeded",
      healthSummary: "🔴 OpenAI quota exhausted",
      actions: openAiQuotaActions(),
      rawMessage: raw,
    };
  }

  return {
    kind: "unknown",
    provider,
    userMessage: truncateGenericError(raw),
    galleryStatus: "Generation failed",
    healthSummary: `🔴 ${providerDisplayName(provider)} error`,
    actions: [],
    rawMessage: raw,
  };
}

export function toJobImageProviderError(
  parsed: ParsedProviderError,
): JobImageProviderError {
  return {
    kind: parsed.kind,
    statusLabel: parsed.galleryStatus,
    userMessage: parsed.userMessage,
    healthSummary: parsed.healthSummary,
    actions: parsed.actions,
    rawMessage: parsed.rawMessage,
  };
}

export function parseGenerationErrorResponse(
  provider: ProviderName,
  data: GenerationErrorResponse,
  statusCode?: number,
): ParsedProviderError {
  if (
    data.code === "QUOTA_EXHAUSTED" &&
    data.provider &&
    data.error?.trim()
  ) {
    const base: ParsedProviderError = {
      kind: "quota_exhausted",
      provider: data.provider,
      userMessage:
        data.provider === "gemini"
          ? geminiQuotaUserMessage()
          : data.error.trim(),
      galleryStatus:
        data.galleryStatus?.trim() ||
        (data.provider === "gemini"
          ? geminiQuotaGalleryStatus()
          : "Quota exceeded"),
      healthSummary:
        data.provider === "gemini"
          ? geminiQuotaHealthSummary()
          : "🔴 OpenAI quota exhausted",
      actions:
        data.provider === "gemini"
          ? geminiQuotaActions()
          : openAiQuotaActions(),
      rawMessage: data.rawError?.trim() || data.error.trim(),
    };

    if (data.provider === "gemini") {
      return attachGeminiDiagnostics(
        base,
        buildGeminiProviderDiagnostics({
          modelName: data.geminiModelName?.trim() || "unknown",
          rawResponse: data.rawError?.trim() || data.error.trim(),
        }),
      );
    }

    return base;
  }

  const rawMessage =
    data.rawError?.trim() ||
    data.error?.trim() ||
    `Generation failed (${statusCode ?? "unknown"}).`;

  return parseProviderError(provider, rawMessage, statusCode);
}

function safeJsonParse(value: string | undefined): unknown {
  if (!value?.trim()) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function parseGeminiProviderError(input: {
  modelName: string;
  statusCode?: number;
  payload: GoogleErrorPayload;
  retryAfter?: string | null;
  rawResponse?: string;
}): ParsedProviderError {
  const message =
    input.payload.error?.message?.trim() ||
    `Gemini image generation failed (${input.statusCode ?? "unknown"}).`;

  return parseProviderError("gemini", message, input.statusCode, {
    geminiPayload: input.payload,
    geminiModelName: input.modelName,
    geminiRetryAfter: input.retryAfter,
    geminiRawResponse:
      input.rawResponse?.trim() || stringifyGeminiPayload(input.payload),
  });
}

export function generationErrorResponseFromParsed(
  parsed: ParsedProviderError,
): GenerationErrorResponse & { status: number } {
  return {
    error: parsed.userMessage,
    code:
      parsed.kind === "quota_exhausted"
        ? "QUOTA_EXHAUSTED"
        : "GENERATION_FAILED",
    provider: parsed.provider,
    galleryStatus: parsed.galleryStatus,
    rawError: parsed.rawMessage,
    status: parsed.kind === "quota_exhausted" ? 429 : 500,
  };
}

export function providerErrorCode(parsed: ParsedProviderError): string {
  return parsed.kind === "quota_exhausted"
    ? "QUOTA_EXHAUSTED"
    : "GENERATION_FAILED";
}

export class ProviderGenerationError extends Error {
  readonly parsed: ParsedProviderError;

  constructor(parsed: ParsedProviderError) {
    super(parsed.userMessage);
    this.name = "ProviderGenerationError";
    this.parsed = parsed;
  }
}

export function throwIfProviderGenerationResponseNotOk(
  provider: ProviderName,
  response: Response,
  data: GenerationErrorResponse,
): void {
  if (response.ok) return;
  throw new ProviderGenerationError(
    parseGenerationErrorResponse(provider, data, response.status),
  );
}

export function resolveCaughtProviderError(
  provider: ProviderName,
  error: unknown,
): ParsedProviderError {
  if (error instanceof ProviderGenerationError) {
    return error.parsed;
  }

  return parseProviderError(provider, ensureError(error).message);
}
