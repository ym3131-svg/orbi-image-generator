import type { ModelChoice } from "@/lib/providers/types";
import { isGptImageModel } from "@/lib/providers/openai";
import {
  DEFAULT_OPENAI_MODEL,
  getMissingProviders,
  isGeminiConnected,
  isOpenAiConnected,
  isProviderConnected,
  type ProviderName,
  type ProviderSettings,
} from "@/lib/providerSettings";
import {
  isGeminiImageCapableModelId,
  migrateGeminiImageModel,
} from "@/lib/providers/geminiModels";
import type { DiagnosticStatus } from "@/lib/productDiagnostics";
import type { ParsedProviderError } from "@/lib/providerErrors";
import type { GeminiProviderDiagnostics } from "@/lib/geminiProviderDiagnostics";
import {
  geminiQuotaActions,
  geminiQuotaGalleryStatus,
} from "@/lib/geminiProviderDiagnostics";

export type ProviderHealthCheck = {
  label: string;
  value: string;
  status: DiagnosticStatus;
};

export type ProviderHealthSnapshot = {
  provider: ProviderName;
  label: string;
  connected: boolean;
  checks: ProviderHealthCheck[];
  status: DiagnosticStatus;
  summaryLabel: string;
  quotaActions?: string[];
};

export type GenerationReadiness = {
  ready: boolean;
  message: string | null;
  missingProviders: ProviderName[];
  snapshots: ProviderHealthSnapshot[];
};

const OPENAI_IMAGE_MODEL_PATTERN = /^(gpt-image|dall-e)/i;

function providerLabel(provider: ProviderName): string {
  return provider === "openai" ? "OpenAI" : "Gemini";
}

function worstStatus(statuses: DiagnosticStatus[]): DiagnosticStatus {
  if (statuses.includes("failure")) return "failure";
  if (statuses.includes("warning")) return "warning";
  return "pass";
}

function providerSummaryLabel(
  apiKeyDetected: boolean,
  connected: boolean,
): string {
  if (connected) return "🟢 Connected";
  if (!apiKeyDetected) return "🔴 Missing API key";
  return "🔴 Provider not ready";
}

export function isOpenAiImageModelConfigured(modelName: string): boolean {
  const trimmed = modelName.trim();
  if (!trimmed) return false;
  return OPENAI_IMAGE_MODEL_PATTERN.test(trimmed);
}

export function isGeminiImageModelConfigured(modelName: string): boolean {
  return isGeminiImageCapableModelId(modelName);
}

export function buildOpenAiHealth(input: {
  settings: ProviderSettings;
  openAiEnvConfigured: boolean;
}): ProviderHealthSnapshot {
  const apiKeyDetected = isOpenAiConnected(
    input.settings,
    input.openAiEnvConfigured,
  );
  const modelName =
    input.settings.openai.modelName.trim() || DEFAULT_OPENAI_MODEL;
  const modelAvailable = isOpenAiImageModelConfigured(modelName);
  const imageGenerationEnabled = apiKeyDetected;

  const checks: ProviderHealthCheck[] = [
    {
      label: "API key detected",
      value: apiKeyDetected
        ? input.openAiEnvConfigured
          ? "Yes · server (.env.local)"
          : "Yes · Provider Settings"
        : "No",
      status: apiKeyDetected ? "pass" : "failure",
    },
    {
      label: "Image generation enabled",
      value: imageGenerationEnabled ? "Yes" : "No",
      status: imageGenerationEnabled ? "pass" : "failure",
    },
    {
      label: "Model available",
      value: modelAvailable
        ? modelName
        : modelName
          ? `${modelName} (unsupported)`
          : "Not configured",
      status: modelAvailable ? "pass" : "failure",
    },
  ];

  const connected = apiKeyDetected && modelAvailable;
  const status = worstStatus(checks.map((check) => check.status));

  return {
    provider: "openai",
    label: "OpenAI",
    connected,
    checks,
    status,
    summaryLabel: providerSummaryLabel(apiKeyDetected, connected),
  };
}

export function buildGeminiHealth(settings: ProviderSettings): ProviderHealthSnapshot {
  const apiKeyDetected = isGeminiConnected(settings);
  const modelName = migrateGeminiImageModel(settings.gemini.modelName);
  const modelAvailable = isGeminiImageModelConfigured(modelName);
  const imageGenerationEnabled = apiKeyDetected;

  const checks: ProviderHealthCheck[] = [
    {
      label: "API key detected",
      value: apiKeyDetected ? "Yes · Provider Settings" : "No",
      status: apiKeyDetected ? "pass" : "failure",
    },
    {
      label: "Image generation enabled",
      value: imageGenerationEnabled ? "Yes" : "No",
      status: imageGenerationEnabled ? "pass" : "failure",
    },
    {
      label: "Model available",
      value: modelAvailable
        ? modelName
        : modelName
          ? `${modelName} (unsupported)`
          : "Not configured",
      status: modelAvailable ? "pass" : "failure",
    },
  ];

  const connected = apiKeyDetected && modelAvailable;
  const status = worstStatus(checks.map((check) => check.status));

  return {
    provider: "gemini",
    label: "Gemini",
    connected,
    checks,
    status,
    summaryLabel: providerSummaryLabel(apiKeyDetected, connected),
  };
}

export function buildProviderHealthSnapshots(input: {
  model: ModelChoice;
  settings: ProviderSettings;
  openAiEnvConfigured: boolean;
}): ProviderHealthSnapshot[] {
  const snapshots: ProviderHealthSnapshot[] = [];

  if (input.model === "openai" || input.model === "both") {
    snapshots.push(
      buildOpenAiHealth({
        settings: input.settings,
        openAiEnvConfigured: input.openAiEnvConfigured,
      }),
    );
  }

  if (input.model === "gemini" || input.model === "both") {
    snapshots.push(buildGeminiHealth(input.settings));
  }

  return snapshots;
}

export function getProviderConfigurationError(
  provider: ProviderName,
): string {
  return `${providerLabel(provider)} API key not configured.`;
}

export function validateGenerationReadiness(input: {
  model: ModelChoice;
  settings: ProviderSettings;
  openAiEnvConfigured: boolean;
}): GenerationReadiness {
  const snapshots = buildProviderHealthSnapshots(input);
  const missingProviders = getMissingProviders(
    input.model,
    input.settings,
    input.openAiEnvConfigured,
  );

  const misconfiguredProviders = snapshots
    .filter((snapshot) => !snapshot.connected)
    .map((snapshot) => snapshot.provider);

  const blockedProviders = [...new Set([...missingProviders, ...misconfiguredProviders])];

  if (blockedProviders.length === 0) {
    return {
      ready: true,
      message: null,
      missingProviders: [],
      snapshots,
    };
  }

  const messages = blockedProviders.map(getProviderConfigurationError);

  return {
    ready: false,
    message: messages.join(" "),
    missingProviders: blockedProviders,
    snapshots,
  };
}

export function isGenerationProviderReady(
  provider: ProviderName,
  settings: ProviderSettings,
  openAiEnvConfigured: boolean,
): boolean {
  if (!isProviderConnected(provider, settings, openAiEnvConfigured)) {
    return false;
  }

  if (provider === "openai") {
    return buildOpenAiHealth({ settings, openAiEnvConfigured }).connected;
  }

  return buildGeminiHealth(settings).connected;
}

export function describeOpenAiModelFamily(modelName: string): string {
  const trimmed = modelName.trim() || DEFAULT_OPENAI_MODEL;
  return isGptImageModel(trimmed) ? "GPT Image" : "DALL·E";
}

export function buildGeminiDiagnosticChecks(
  diagnostics: GeminiProviderDiagnostics,
): ProviderHealthCheck[] {
  const checks: ProviderHealthCheck[] = [
    {
      label: "Model",
      value: diagnostics.modelName,
      status: "pass",
    },
    {
      label: "Status",
      value:
        diagnostics.quotaStatus === "quota_unavailable"
          ? geminiQuotaGalleryStatus()
          : diagnostics.quotaStatus === "available"
            ? "Available"
            : "Error",
      status:
        diagnostics.quotaStatus === "available"
          ? "pass"
          : diagnostics.quotaStatus === "quota_unavailable"
            ? "failure"
            : "warning",
    },
  ];

  if (diagnostics.projectId) {
    checks.push({
      label: "Project ID",
      value: diagnostics.projectId,
      status: "pass",
    });
  }

  if (diagnostics.billingStatus) {
    checks.push({
      label: "Billing status",
      value: diagnostics.billingStatus,
      status: "warning",
    });
  }

  if (diagnostics.quotaResponse) {
    checks.push({
      label: "Quota response",
      value: diagnostics.quotaResponse,
      status:
        diagnostics.quotaStatus === "quota_unavailable" ? "failure" : "pass",
    });
  }

  if (diagnostics.retryAfter) {
    checks.push({
      label: "Retry-After",
      value: diagnostics.retryAfter,
      status: "warning",
    });
  }

  return checks;
}

export function applyProviderQuotaStatus(
  snapshots: ProviderHealthSnapshot[],
  quotaByProvider: Partial<Record<ProviderName, ParsedProviderError>>,
): ProviderHealthSnapshot[] {
  return snapshots.map((snapshot) => {
    const quota = quotaByProvider[snapshot.provider];
    if (!quota || quota.kind !== "quota_exhausted") {
      return snapshot;
    }

    if (snapshot.provider === "gemini" && quota.geminiDiagnostics) {
      const checks = buildGeminiDiagnosticChecks(quota.geminiDiagnostics);

      return {
        ...snapshot,
        connected: false,
        checks,
        status: "failure",
        summaryLabel: quota.healthSummary,
        quotaActions: quota.actions,
      };
    }

    const checks: ProviderHealthCheck[] = [
      ...snapshot.checks,
      {
        label: "Quota status",
        value: quota.galleryStatus,
        status: "failure",
      },
    ];

    return {
      ...snapshot,
      connected: false,
      checks,
      status: "failure",
      summaryLabel: quota.healthSummary,
      quotaActions: quota.actions,
    };
  });
}

export function applyGeminiProbeDiagnostics(
  snapshots: ProviderHealthSnapshot[],
  diagnostics: GeminiProviderDiagnostics | null | undefined,
): ProviderHealthSnapshot[] {
  if (!diagnostics) return snapshots;

  return snapshots.map((snapshot) => {
    if (snapshot.provider !== "gemini") return snapshot;

    if (diagnostics.quotaStatus !== "quota_unavailable") {
      return snapshot;
    }

    return {
      ...snapshot,
      connected: false,
      checks: buildGeminiDiagnosticChecks(diagnostics),
      status: "failure",
      summaryLabel: "🔴 Quota unavailable",
      quotaActions: geminiQuotaActions(),
    };
  });
}
