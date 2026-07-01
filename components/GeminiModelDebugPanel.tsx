"use client";

import {
  buildGeminiGenerateContentEndpoint,
  GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE,
  GEMINI_MODEL_REQUIRED_MESSAGE,
  GEMINI_IMAGE_MODEL_OPTIONS,
  isGeminiImageCapableModelId,
  maskGeminiEndpointApiKey,
  migrateGeminiImageModel,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";
import type { ModelChoice } from "@/lib/providers/types";
import type { ProviderSettings } from "@/lib/providerSettings";

function formatModelError(modelName: string): string | null {
  const trimmed = modelName.trim();
  if (!trimmed || trimmed.toLowerCase() === "gemini") {
    return GEMINI_MODEL_REQUIRED_MESSAGE;
  }
  if (!isGeminiImageCapableModelId(trimmed)) {
    return GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE;
  }
  return null;
}

export function GeminiModelDebugPanel({
  model,
  settings,
  developerModeEnabled = false,
}: {
  model: ModelChoice;
  settings: ProviderSettings;
  developerModeEnabled?: boolean;
}) {
  if (!developerModeEnabled) return null;
  if (model !== "gemini" && model !== "both") return null;

  const requestedModel = settings.gemini.modelName.trim();
  const migratedModel = migrateGeminiImageModel(settings.gemini.modelName);
  const modelError = formatModelError(requestedModel);

  let validatedModel: string = migratedModel;
  try {
    validatedModel = resolveGeminiImageModel(requestedModel || migratedModel);
  } catch {
    validatedModel = migratedModel;
  }

  const endpoint = settings.gemini.apiKey.trim()
    ? maskGeminiEndpointApiKey(
        buildGeminiGenerateContentEndpoint(
          validatedModel,
          settings.gemini.apiKey,
        ),
      )
    : "Add a Gemini API key to preview the endpoint.";

  return (
    <div className="overflow-hidden rounded-xl border border-cyan-500/20 bg-cyan-500/5">
      <div className="border-b border-cyan-500/15 px-5 py-4">
        <p className="text-[13px] font-semibold text-cyan-200">
          Gemini Image Model
        </p>
        <p className="mt-1 text-[12px] text-muted">
          Developer view — requested, validated, and REST endpoint
        </p>
      </div>
      <div className="space-y-3 px-5 py-4 text-[12px]">
        <dl className="space-y-2">
          <div>
            <dt className="text-muted">Requested model</dt>
            <dd className="break-all font-medium text-foreground">
              {requestedModel || "Not selected"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Validated model</dt>
            <dd className="break-all font-medium text-foreground">
              {modelError ? "—" : validatedModel}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Actual endpoint</dt>
            <dd className="break-all font-mono text-[11px] leading-relaxed text-foreground">
              {endpoint}
            </dd>
          </div>
        </dl>
        {modelError && (
          <p className="text-[12px] leading-relaxed text-red-300">{modelError}</p>
        )}
        <p className="text-[11px] text-muted">
          Allowed models:{" "}
          {GEMINI_IMAGE_MODEL_OPTIONS.map((option) => option.value).join(", ")}
        </p>
      </div>
    </div>
  );
}
