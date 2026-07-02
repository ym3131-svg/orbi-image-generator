import { requireApiAuth } from "@/lib/apiAuth.server";
import { runGeminiQuickTest } from "@/lib/geminiQuickTest";
import {
  GEMINI_MODEL_REQUIRED_MESSAGE,
  resolveGeminiImageModel,
} from "@/lib/providers/geminiModels";
import { NextResponse } from "next/server";

export type GeminiQuickTestRequest = {
  apiKey?: string;
  modelName?: string;
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as GeminiQuickTestRequest;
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

    const result = await runGeminiQuickTest({ apiKey, modelName });
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gemini quick test failed.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
