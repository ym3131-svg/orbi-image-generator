import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { scoreEnvironmentalIntegrationWithVision } from "@/lib/environmentalIntegrationScore.server";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import {
  hasReferenceCameraDna,
  normalizeReferenceCameraDna,
} from "@/lib/referenceCameraDna";
import {
  hasReferenceLightingDna,
  normalizeReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import { normalizeProductVisualDna } from "@/lib/productVisualDna";
import { NextResponse } from "next/server";

export type ScoreEnvironmentalIntegrationRequest = {
  generatedImageSrc: string;
  creativeReferences: CreativeReferenceImage[];
  referenceCameraDna: unknown;
  referenceLightingDna?: unknown;
  referenceProductOccupancy?: number;
  productGroup?: {
    label?: string;
    productVisualDna?: unknown;
  };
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
    const body = (await request.json()) as ScoreEnvironmentalIntegrationRequest;
    const {
      generatedImageSrc,
      creativeReferences,
      referenceCameraDna,
      referenceLightingDna,
      referenceProductOccupancy,
      productGroup,
      openaiApiKey,
    } = body;

    if (!generatedImageSrc?.trim()) {
      return NextResponse.json(
        {
          error:
            "A generated image is required for environmental integration scoring.",
        },
        { status: 400 },
      );
    }

    const normalizedCamera = normalizeReferenceCameraDna(referenceCameraDna);
    if (!hasReferenceCameraDna(normalizedCamera)) {
      return NextResponse.json(
        { error: "Reference camera DNA is required for scoring." },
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

    const normalizedLighting = referenceLightingDna
      ? normalizeReferenceLightingDna(referenceLightingDna)
      : null;

    console.log("[score-environmental-integration] scoring generation", {
      referenceCount: creativeReferences?.length ?? 0,
      hasLighting: normalizedLighting
        ? hasReferenceLightingDna(normalizedLighting)
        : false,
    });

    const environmentalIntegrationScore =
      await scoreEnvironmentalIntegrationWithVision(
        apiKey,
        generatedImageSrc.trim(),
        Array.isArray(creativeReferences) ? creativeReferences : [],
        normalizedCamera,
        normalizedLighting &&
          hasReferenceLightingDna(normalizedLighting)
          ? normalizedLighting
          : undefined,
        typeof referenceProductOccupancy === "number"
          ? referenceProductOccupancy
          : undefined,
        productGroup?.label?.trim(),
        productGroup?.productVisualDna
          ? normalizeProductVisualDna(productGroup.productVisualDna)
          : undefined,
      );

    console.log("[score-environmental-integration] result", {
      overallScore: environmentalIntegrationScore.overallScore,
      issueCount: environmentalIntegrationScore.issues.length,
    });

    return NextResponse.json({ environmentalIntegrationScore });
  } catch (error) {
    console.error(
      "[score-environmental-integration] failed",
      ensureError(error).message,
    );
    return Response.json({ error: ensureError(error).message }, { status: 500 });
  }
}
