export const GEMINI_IMAGE_MODEL_OPTIONS = [
  {
    value: "gemini-2.5-flash-image",
    label: "gemini-2.5-flash-image",
  },
  {
    value: "gemini-2.0-flash-preview-image-generation",
    label: "gemini-2.0-flash-preview-image-generation",
  },
] as const;

export type GeminiImageModelId =
  (typeof GEMINI_IMAGE_MODEL_OPTIONS)[number]["value"];

export const DEFAULT_GEMINI_IMAGE_MODEL: GeminiImageModelId =
  "gemini-2.5-flash-image";

export const GEMINI_MODEL_REQUIRED_MESSAGE =
  "Please select a Gemini image model.";

export const GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE =
  "This Gemini model does not support image generation.";

const ALLOWED_GEMINI_IMAGE_MODELS = new Set<string>(
  GEMINI_IMAGE_MODEL_OPTIONS.map((option) => option.value),
);

type GeminiModelListResponse = {
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
  error?: { message?: string };
};

export type GeminiModelValidation = {
  requestedModel: string;
  validatedModel: string;
};

export function isAllowedGeminiImageModel(modelName: string): boolean {
  return ALLOWED_GEMINI_IMAGE_MODELS.has(modelName.trim());
}

export function isGeminiImageCapableModelId(modelName: string): boolean {
  const trimmed = modelName.trim();
  if (!trimmed || trimmed.toLowerCase() === "gemini") {
    return false;
  }

  if (!isAllowedGeminiImageModel(trimmed)) {
    return false;
  }

  return (
    trimmed.includes("image") ||
    trimmed.includes("image-generation") ||
    trimmed.includes("preview-image")
  );
}

export function resolveGeminiImageModel(requested?: string | null): string {
  const trimmed = requested?.trim() ?? "";

  if (!trimmed || trimmed.toLowerCase() === "gemini") {
    throw new Error(GEMINI_MODEL_REQUIRED_MESSAGE);
  }

  if (!isGeminiImageCapableModelId(trimmed)) {
    throw new Error(GEMINI_MODEL_NOT_IMAGE_CAPABLE_MESSAGE);
  }

  return trimmed;
}

export function migrateGeminiImageModel(modelName: string): GeminiImageModelId {
  const trimmed = modelName.trim();
  if (isAllowedGeminiImageModel(trimmed)) {
    return trimmed as GeminiImageModelId;
  }
  return DEFAULT_GEMINI_IMAGE_MODEL;
}

/** @deprecated Use migrateGeminiImageModel — never silently maps to unrelated models. */
export function normalizeGeminiModelId(modelName: string): string {
  return migrateGeminiImageModel(modelName);
}

export function buildGeminiGenerateContentEndpoint(
  modelName: string,
  apiKey: string,
): string {
  const validatedModel = resolveGeminiImageModel(modelName);
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(validatedModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
}

export function maskGeminiEndpointApiKey(endpoint: string): string {
  return endpoint.replace(/([?&]key=)([^&]+)/i, "$1••••••••");
}

function fetchGeminiModelList(
  apiKey: string,
): Promise<GeminiModelListResponse> {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
  ).then((response) =>
    response.json().then((payload: GeminiModelListResponse) => {
      if (!response.ok) {
        throw new Error(
          payload.error?.message ??
            `Gemini model list failed (${response.status})`,
        );
      }
      return payload;
    }),
  );
}

export function isGeminiImageCapableModel(model: {
  name?: string;
  supportedGenerationMethods?: string[];
}): boolean {
  const modelId = model.name?.replace(/^models\//, "") ?? "";
  if (!modelId) return false;

  if (isAllowedGeminiImageModel(modelId)) {
    return true;
  }

  return modelId.includes("image");
}

export async function listGeminiImageModels(apiKey: string): Promise<string[]> {
  const payload = await fetchGeminiModelList(apiKey);

  return (payload.models ?? [])
    .filter(isGeminiImageCapableModel)
    .map((model) => model.name!.replace(/^models\//, ""))
    .filter((modelId) => isGeminiImageCapableModelId(modelId));
}

export async function validateGeminiImageModel(
  apiKey: string,
  requestedModel: string,
): Promise<GeminiModelValidation> {
  const requested = resolveGeminiImageModel(requestedModel);
  const available = await listGeminiImageModels(apiKey);

  if (!available.includes(requested)) {
    const allowed = GEMINI_IMAGE_MODEL_OPTIONS.map((option) => option.value);
    const suggested = allowed.filter((model) => available.includes(model));

    throw new Error(
      suggested.length > 0
        ? `Gemini model "${requested}" is not available for this API key. Available image models: ${suggested.join(", ")}`
        : `Gemini model "${requested}" is not available for this API key. Available image models: ${available.slice(0, 6).join(", ") || "none listed for this API key"}`,
    );
  }

  return {
    requestedModel: requested,
    validatedModel: requested,
  };
}

export const GEMINI_IMAGE_MODEL_HINTS = GEMINI_IMAGE_MODEL_OPTIONS.map(
  (option) => option.value,
);
