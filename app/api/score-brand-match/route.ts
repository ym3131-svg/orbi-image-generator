import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import type { BrandMatchReferenceInput } from "@/lib/brandMatchScore";
import { normalizeBrandMatchScore } from "@/lib/brandMatchScore";
import { scoreBrandMatchWithVision } from "@/lib/brandMatchScore.server";
import type { BrandMatchScore } from "@/lib/brandMatchScore";
import { NextResponse } from "next/server";

export type ScoreBrandMatchRequest = {
  generatedImageSrc: string;
  referenceImageUrls: string[];
  visualDnaReferences: BrandMatchReferenceInput[];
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
    const body = (await request.json()) as ScoreBrandMatchRequest;
    const {
      generatedImageSrc,
      referenceImageUrls,
      visualDnaReferences,
      openaiApiKey,
    } = body;

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        { error: "A generated image is required for brand match scoring." },
        { status: 400 },
      );
    }

    if (!Array.isArray(referenceImageUrls) || referenceImageUrls.length === 0) {
      return NextResponse.json(
        { error: "Reference website images are required for brand scoring." },
        { status: 400 },
      );
    }

    if (!Array.isArray(visualDnaReferences) || visualDnaReferences.length === 0) {
      return NextResponse.json(
        { error: "Brand Visual DNA references are required." },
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

    console.log("[score-brand-match] scoring generation", {
      referenceImageCount: referenceImageUrls.length,
      visualDnaReferenceCount: visualDnaReferences.length,
    });

    const brandMatchScore: BrandMatchScore = await scoreBrandMatchWithVision(
      apiKey,
      generatedImageSrc,
      referenceImageUrls,
      visualDnaReferences,
    );

    console.log("[score-brand-match] result", {
      brandScore: brandMatchScore.brandScore,
      issueCount: brandMatchScore.issues.length,
    });

    return NextResponse.json({ brandMatchScore });
  } catch (error) {
    console.error("SERVER ERROR:", error);

    const err = ensureError(error);

    return Response.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}

export { normalizeBrandMatchScore };
