import {
  stringifyGeminiPayload,
  type GoogleErrorPayload,
} from "@/lib/geminiProviderDiagnostics";
import { extractGeminiImageSrcFromParts } from "@/lib/providers/gemini";
import {
  buildGeminiGenerateContentEndpoint,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";

export const GEMINI_QUICK_TEST_PROMPT = "A red apple on a wooden table.";

export type GeminiQuickTestResult = {
  success: boolean;
  model: string;
  endpoint: string;
  latencyMs: number;
  rawGoogleError: string | null;
};

type GeminiGenerateResponse = GoogleErrorPayload & {
  candidates?: Array<{
    content?: {
      parts?: Record<string, unknown>[];
    };
  }>;
};

const REQUEST_TIMEOUT_MS = 45_000;

function hasGeneratedImage(payload: GeminiGenerateResponse): boolean {
  for (const candidate of payload.candidates ?? []) {
    const src = extractGeminiImageSrcFromParts(candidate.content?.parts ?? []);
    if (src) return true;
  }
  return false;
}

function formatRawGoogleError(
  response: Response,
  rawText: string,
  payload: GeminiGenerateResponse,
): string {
  if (payload.error) {
    return stringifyGeminiPayload(payload);
  }

  if (rawText.trim()) {
    return rawText.trim();
  }

  return `HTTP ${response.status} ${response.statusText}`.trim();
}

export async function runGeminiQuickTest(input: {
  apiKey: string;
  modelName: string;
}): Promise<GeminiQuickTestResult> {
  const model = resolveGeminiImageModel(input.modelName);
  const apiKey = input.apiKey.trim();
  const endpoint = buildGeminiGenerateContentEndpoint(model, apiKey);
  const startedAt = Date.now();

  console.log("[gemini-quick-test] started", { model, endpoint });

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: GEMINI_QUICK_TEST_PROMPT }],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const rawText = await response.text();
    const latencyMs = Date.now() - startedAt;

    let payload: GeminiGenerateResponse = {};
    try {
      payload = JSON.parse(rawText) as GeminiGenerateResponse;
    } catch {
      const result: GeminiQuickTestResult = {
        success: false,
        model,
        endpoint,
        latencyMs,
        rawGoogleError: rawText.trim() || `HTTP ${response.status}`,
      };

      console.log("[gemini-quick-test] finished", result);
      return result;
    }

    const success = response.ok && hasGeneratedImage(payload);
    const rawGoogleError = success
      ? null
      : formatRawGoogleError(response, rawText, payload);

    const result: GeminiQuickTestResult = {
      success,
      model,
      endpoint,
      latencyMs,
      rawGoogleError,
    };

    console.log("[gemini-quick-test] finished", {
      success: result.success,
      model: result.model,
      latencyMs: result.latencyMs,
      rawGoogleError: result.rawGoogleError,
    });

    return result;
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const message =
      error instanceof Error ? error.message : "Gemini quick test failed.";

    const result: GeminiQuickTestResult = {
      success: false,
      model,
      endpoint,
      latencyMs,
      rawGoogleError: message,
    };

    console.log("[gemini-quick-test] finished", result);
    return result;
  }
}
