import { requireApiAuth } from "@/lib/apiAuth.server";
import { probeGeminiCapabilities } from "@/lib/geminiCapabilityProbe";
import type { GeminiCapabilityReport } from "@/lib/geminiCapabilityTypes";
import {
  GEMINI_MODEL_REQUIRED_MESSAGE,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";
import { NextResponse } from "next/server";

export type GeminiCapabilitiesRequest = {
  apiKey?: string;
  modelName?: string;
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as GeminiCapabilitiesRequest;
    const apiKey = body.apiKey?.trim();
    const modelName = body.modelName?.trim();

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is required." },
        { status: 400 },
      );
    }

    if (!modelName) {
      return NextResponse.json(
        { error: GEMINI_MODEL_REQUIRED_MESSAGE },
        { status: 400 },
      );
    }

    resolveGeminiImageModel(modelName);

    const report: GeminiCapabilityReport = await probeGeminiCapabilities({
      apiKey,
      modelName,
    });

    return NextResponse.json(report);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gemini capability probe failed.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
