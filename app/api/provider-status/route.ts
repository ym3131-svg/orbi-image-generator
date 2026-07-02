import { requireApiAuth } from "@/lib/apiAuth.server";
import { NextResponse } from "next/server";
import { DEFAULT_OPENAI_MODEL } from "@/lib/providerSettings";
import { buildOpenAiHealth } from "@/lib/providerHealth";
import { EMPTY_PROVIDER_SETTINGS } from "@/lib/providerSettings";

export async function GET(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  const openAiEnvConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const openAiHealth = buildOpenAiHealth({
    settings: {
      ...EMPTY_PROVIDER_SETTINGS,
      openai: {
        ...EMPTY_PROVIDER_SETTINGS.openai,
        modelName: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
      },
    },
    openAiEnvConfigured,
  });

  return NextResponse.json({
    openAiEnvConfigured,
    openai: {
      apiKeyDetected: openAiHealth.checks.find(
        (check) => check.label === "API key detected",
      )?.status === "pass",
      imageGenerationEnabled:
        openAiHealth.checks.find(
          (check) => check.label === "Image generation enabled",
        )?.status === "pass",
      modelAvailable:
        openAiHealth.checks.find((check) => check.label === "Model available")
          ?.status === "pass",
      modelName:
        openAiHealth.checks.find((check) => check.label === "Model available")
          ?.value ?? DEFAULT_OPENAI_MODEL,
      connected: openAiHealth.connected,
    },
  });
}
