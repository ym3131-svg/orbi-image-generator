import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { scoreAestheticQualityWithVision } from "@/lib/aestheticQualityScore.server";
import {
  resolveCampaignPromptStrategy,
  type CampaignPromptStrategy,
} from "@/lib/campaignPromptStrategy";
import type { SceneBehavior, ReferenceStrengthLevel } from "@/lib/campaignGeneration";
import { NextResponse } from "next/server";

export type ScoreAestheticQualityRequest = {
  generatedImageSrc: string;
  promptStrategy?: CampaignPromptStrategy;
  sceneBehavior?: SceneBehavior;
  referenceStrength?: ReferenceStrengthLevel;
  referenceStyling?: string;
  referenceColorPalette?: string;
  openaiApiKey?: string;
};

function resolveOpenAiKey(clientKey?: string): string | null {
  const envKey = process.env.OPENAI_API_KEY?.trim();
  const key = clientKey?.trim() || envKey;
  return key || null;
}

function resolveStrategy(body: ScoreAestheticQualityRequest): CampaignPromptStrategy {
  if (
    body.promptStrategy?.sceneBehavior &&
    body.promptStrategy?.referenceStrength
  ) {
    return body.promptStrategy;
  }

  return resolveCampaignPromptStrategy({
    sceneBehavior: body.sceneBehavior ?? "variations",
    referenceStrength: body.referenceStrength ?? "low",
  });
}

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as ScoreAestheticQualityRequest;
    const {
      generatedImageSrc,
      referenceStyling,
      referenceColorPalette,
      openaiApiKey,
    } = body;

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        { error: "A generated image is required for aesthetic quality scoring." },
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

    const promptStrategy = resolveStrategy(body);

    console.log("[score-aesthetic-quality] scoring generation", {
      behavior: promptStrategy.sceneBehavior,
      strength: promptStrategy.referenceStrengthPercent,
    });

    const aestheticQualityScore = await scoreAestheticQualityWithVision(
      apiKey,
      generatedImageSrc.trim(),
      promptStrategy,
      referenceStyling,
      referenceColorPalette,
    );

    console.log("[score-aesthetic-quality] result", {
      overallScore: aestheticQualityScore.overallScore,
      issueCount: aestheticQualityScore.issues.length,
    });

    return NextResponse.json({ aestheticQualityScore });
  } catch (error) {
    console.error("[score-aesthetic-quality] failed", ensureError(error).message);
    return Response.json({ error: ensureError(error).message }, { status: 500 });
  }
}
