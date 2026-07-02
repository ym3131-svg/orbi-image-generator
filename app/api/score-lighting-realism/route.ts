import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { scoreLightingRealismWithVision } from "@/lib/lightingRealismScore.server";
import {
  hasReferenceLightingDna,
  normalizeReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import { NextResponse } from "next/server";

export type ScoreLightingRealismRequest = {
  generatedImageSrc: string;
  referenceLightingDna: unknown;
  openaiApiKey?: string;
};

function resolveOpenAiKey(clientKey?: string): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as ScoreLightingRealismRequest;
    const { generatedImageSrc, referenceLightingDna, openaiApiKey } = body;

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        { error: "A generated image is required for lighting realism scoring." },
        { status: 400 },
      );
    }

    const normalizedReference =
      normalizeReferenceLightingDna(referenceLightingDna);
    if (!hasReferenceLightingDna(normalizedReference)) {
      return NextResponse.json(
        { error: "Reference lighting DNA is required for scoring." },
        { status: 400 },
      );
    }

    const apiKey = resolveOpenAiKey(openaiApiKey);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "OpenAI API key is not configured. Add a key in Provider Settings or OPENAI_API_KEY in .env.local.",
          code: "NO_API_KEY",
        },
        { status: 503 },
      );
    }

    console.log("[score-lighting-realism] scoring generation");

    const lightingRealismScore = await scoreLightingRealismWithVision(
      apiKey,
      generatedImageSrc.trim(),
      normalizedReference,
    );

    console.log("[score-lighting-realism] result", {
      overallScore: lightingRealismScore.overallScore,
      issueCount: lightingRealismScore.issues.length,
    });

    return NextResponse.json({ lightingRealismScore });
  } catch (error) {
    console.error("[score-lighting-realism] failed", ensureError(error).message);
    return Response.json({ error: ensureError(error).message }, { status: 500 });
  }
}
