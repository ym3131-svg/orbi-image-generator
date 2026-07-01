import {
  buildGeminiProviderDiagnostics,
  logGeminiProviderDiagnostics,
  parseGeminiErrorPayload,
  stringifyGeminiPayload,
  type GeminiProviderDiagnostics,
  type GoogleErrorPayload,
} from "@/lib/geminiProviderDiagnostics";
import { parseGeminiProviderError } from "@/lib/providerErrors";
import { resolveGeminiImageModel } from "@/lib/providers/geminiModels";

const PROBE_PROMPT = "Minimal quota probe — single white product on neutral background.";

type GeminiGenerateResponse = GoogleErrorPayload & {
  candidates?: unknown[];
};

export async function probeGeminiImageQuota(input: {
  apiKey: string;
  modelName: string;
}): Promise<GeminiProviderDiagnostics> {
  const modelName = resolveGeminiImageModel(input.modelName);
  const apiKey = input.apiKey.trim();

  if (!apiKey) {
    return buildGeminiProviderDiagnostics({
      modelName,
      rawResponse: "Gemini API key not configured.",
    });
  }

  console.log("[gemini-diagnostics] probe started", { modelName });

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: PROBE_PROMPT }],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );

  const payload = (await response.json()) as GeminiGenerateResponse;
  const rawResponse = stringifyGeminiPayload(payload);
  const retryAfter = response.headers.get("retry-after");

  if (!response.ok) {
    const parsed = parseGeminiProviderError({
      modelName,
      statusCode: response.status,
      payload: parseGeminiErrorPayload(payload),
      retryAfter,
      rawResponse,
    });

    const diagnostics =
      parsed.geminiDiagnostics ??
      buildGeminiProviderDiagnostics({
        modelName,
        payload: parseGeminiErrorPayload(payload),
        rawResponse,
        retryAfter,
        httpStatus: response.status,
      });

    logGeminiProviderDiagnostics(diagnostics);
    return diagnostics;
  }

  const diagnostics = buildGeminiProviderDiagnostics({
    modelName,
    payload: parseGeminiErrorPayload(payload),
    rawResponse,
    retryAfter,
    httpStatus: response.status,
  });

  logGeminiProviderDiagnostics({
    ...diagnostics,
    quotaStatus: "available",
  });

  return {
    ...diagnostics,
    quotaStatus: "available",
    quotaResponse: "GenerateContent succeeded",
  };
}
