import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { analyzeCreativeReferencesWithVision } from "@/lib/referenceDnaAnalysis";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { NextResponse } from "next/server";

export type AnalyzeCreativeReferencesRequest = {
  creativeReferences: CreativeReferenceImage[];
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
    const body = (await request.json()) as AnalyzeCreativeReferencesRequest;
    const { creativeReferences, openaiApiKey } = body;

    if (!creativeReferences?.length) {
      return NextResponse.json(
        { error: "At least one creative reference image is required." },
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

    console.log("[analyze-creative-references] Incoming request", {
      referenceCount: creativeReferences.length,
    });

    const referenceDna = await analyzeCreativeReferencesWithVision(
      apiKey,
      creativeReferences,
    );

    console.log("[analyze-creative-references] complete", {
      occupancy: referenceDna.referenceProductOccupancy,
      confidence: referenceDna.confidence,
      lightingDna: referenceDna.lightingDna,
      reflectionDna: referenceDna.reflectionDna,
      cameraDna: referenceDna.cameraDna,
    });

    return NextResponse.json({ referenceDna });
  } catch (error) {
    console.error("[analyze-creative-references] failed", ensureError(error).message);
    return Response.json(
      { error: ensureError(error).message },
      { status: 500 },
    );
  }
}
