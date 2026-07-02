import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { scoreReflectionRealismWithVision } from "@/lib/reflectionRealismScore.server";
import {
  hasReferenceReflectionDna,
  normalizeReferenceReflectionDna,
} from "@/lib/referenceReflectionDna";
import { normalizeProductSurfaceDna } from "@/lib/productSurfaceDna";
import { NextResponse } from "next/server";

export type ScoreReflectionRealismRequest = {
  generatedImageSrc: string;
  referenceReflectionDna: unknown;
  productSurfaceDna?: unknown;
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
    const body = (await request.json()) as ScoreReflectionRealismRequest;
    const {
      generatedImageSrc,
      referenceReflectionDna,
      productSurfaceDna,
      openaiApiKey,
    } = body;

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        {
          error:
            "A generated image is required for reflection realism scoring.",
        },
        { status: 400 },
      );
    }

    const normalizedReference =
      normalizeReferenceReflectionDna(referenceReflectionDna);
    if (!hasReferenceReflectionDna(normalizedReference)) {
      return NextResponse.json(
        { error: "Reference reflection DNA is required for scoring." },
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

    console.log("[score-reflection-realism] scoring generation");

    const reflectionRealismScore = await scoreReflectionRealismWithVision(
      apiKey,
      generatedImageSrc.trim(),
      normalizedReference,
      productSurfaceDna
        ? normalizeProductSurfaceDna(productSurfaceDna)
        : undefined,
    );

    console.log("[score-reflection-realism] result", {
      overallScore: reflectionRealismScore.overallScore,
      issueCount: reflectionRealismScore.issues.length,
    });

    return NextResponse.json({ reflectionRealismScore });
  } catch (error) {
    console.error(
      "[score-reflection-realism] failed",
      ensureError(error).message,
    );
    return Response.json({ error: ensureError(error).message }, { status: 500 });
  }
}
