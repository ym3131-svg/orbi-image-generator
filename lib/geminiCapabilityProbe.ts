import { geminiCapabilityReferenceInlinePart } from "@/lib/geminiCapabilityFixtures";
import type {
  GeminiCapabilityReport,
  GeminiCapabilityTestId,
  GeminiCapabilityTestResult,
} from "@/lib/geminiCapabilityTypes";
import {
  stringifyGeminiPayload,
  type GoogleErrorPayload,
} from "@/lib/geminiProviderDiagnostics";
import { extractGeminiImageSrcFromParts } from "@/lib/providers/gemini";
import { resolveGeminiImageModel } from "@/lib/providers/geminiModels";

export type {
  GeminiCapabilityReport,
  GeminiCapabilityTestId,
  GeminiCapabilityTestResult,
} from "@/lib/geminiCapabilityTypes";
export {
  geminiCapabilityHeadline,
  geminiCapabilitySummaryLines,
} from "@/lib/geminiCapabilityTypes";

type GeminiPart = Record<string, unknown>;

type GeminiGenerateResponse = GoogleErrorPayload & {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
};

type CapabilityTestDefinition = {
  id: GeminiCapabilityTestId;
  label: string;
  buildBody: () => Record<string, unknown>;
  evaluateSuccess: (payload: GeminiGenerateResponse) => boolean;
};

const REQUEST_TIMEOUT_MS = 45_000;

function geminiEndpoint(modelName: string, apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

function extractTextFromPayload(payload: GeminiGenerateResponse): string | null {
  for (const candidate of payload.candidates ?? []) {
    for (const part of candidate.content?.parts ?? []) {
      const text = part.text;
      if (typeof text === "string" && text.trim()) {
        return text.trim();
      }
    }
  }
  return null;
}

function hasGeneratedImage(payload: GeminiGenerateResponse): boolean {
  for (const candidate of payload.candidates ?? []) {
    const src = extractGeminiImageSrcFromParts(candidate.content?.parts ?? []);
    if (src) return true;
  }
  return false;
}

function extractErrorMessage(payload: GeminiGenerateResponse): string | null {
  const message = payload.error?.message?.trim();
  if (message) return message;

  const status = payload.error?.status?.trim();
  if (status) return status;

  return null;
}

function buildStatusLabel(httpStatus: number, payload: GeminiGenerateResponse): string {
  if (httpStatus >= 200 && httpStatus < 300) return "ok";
  return payload.error?.status?.trim() || String(httpStatus);
}

async function runCapabilityTest(input: {
  apiKey: string;
  modelName: string;
  definition: CapabilityTestDefinition;
}): Promise<GeminiCapabilityTestResult> {
  const startedAt = Date.now();
  const { apiKey, modelName, definition } = input;

  try {
    const response = await fetch(geminiEndpoint(modelName, apiKey), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(definition.buildBody()),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const payload = (await response.json()) as GeminiGenerateResponse;
    const latency = Date.now() - startedAt;
    const status = buildStatusLabel(response.status, payload);
    const success = response.ok && definition.evaluateSuccess(payload);
    const error = success
      ? null
      : extractErrorMessage(payload) ||
        (response.ok
          ? "Request succeeded but expected output was missing."
          : `HTTP ${response.status}`);

    const result: GeminiCapabilityTestResult = {
      id: definition.id,
      label: definition.label,
      success,
      model: modelName,
      status,
      error,
      latency,
    };

    console.log("[gemini-capabilities]", {
      test: definition.id,
      success: result.success,
      model: result.model,
      status: result.status,
      error: result.error,
      latency: result.latency,
    });

    if (!response.ok) {
      console.log("[gemini-capabilities] raw response", {
        test: definition.id,
        body: stringifyGeminiPayload(payload),
      });
    }

    return result;
  } catch (error) {
    const latency = Date.now() - startedAt;
    const message =
      error instanceof Error ? error.message : "Gemini capability test failed.";

    const result: GeminiCapabilityTestResult = {
      id: definition.id,
      label: definition.label,
      success: false,
      model: modelName,
      status: "error",
      error: message,
      latency,
    };

    console.log("[gemini-capabilities]", {
      test: definition.id,
      success: false,
      model: modelName,
      status: "error",
      error: message,
      latency,
    });

    return result;
  }
}

function buildTestDefinitions(): CapabilityTestDefinition[] {
  const referencePart = geminiCapabilityReferenceInlinePart();

  return [
    {
      id: "text",
      label: "Text",
      buildBody: () => ({
        contents: [
          {
            parts: [{ text: "Say hello." }],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT"],
        },
      }),
      evaluateSuccess: (payload) => Boolean(extractTextFromPayload(payload)),
    },
    {
      id: "simple-image",
      label: "Simple image",
      buildBody: () => ({
        contents: [
          {
            parts: [{ text: "A red apple on a table." }],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      evaluateSuccess: (payload) => hasGeneratedImage(payload),
    },
    {
      id: "single-reference",
      label: "One reference",
      buildBody: () => ({
        contents: [
          {
            parts: [
              referencePart,
              { text: "Photograph this object on a table." },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      evaluateSuccess: (payload) => hasGeneratedImage(payload),
    },
    {
      id: "multi-reference",
      label: "Multi-image",
      buildBody: () => ({
        contents: [
          {
            parts: [
              referencePart,
              referencePart,
              referencePart,
              referencePart,
              { text: "Photograph this object on a table." },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      evaluateSuccess: (payload) => hasGeneratedImage(payload),
    },
  ];
}

export async function probeGeminiCapabilities(input: {
  apiKey: string;
  modelName: string;
}): Promise<GeminiCapabilityReport> {
  const modelName = resolveGeminiImageModel(input.modelName);
  const apiKey = input.apiKey.trim();

  console.log("[gemini-capabilities] probe started", { model: modelName });

  const tests: GeminiCapabilityTestResult[] = [];

  for (const definition of buildTestDefinitions()) {
    tests.push(
      await runCapabilityTest({
        apiKey,
        modelName,
        definition,
      }),
    );
  }

  console.log("[gemini-capabilities] probe finished", {
    model: modelName,
    passed: tests.filter((test) => test.success).length,
    total: tests.length,
  });

  return {
    model: modelName,
    tests,
  };
}
