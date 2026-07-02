import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { measureProductOccupancyWithVision } from "@/lib/productScaleMatch";
import { NextResponse } from "next/server";

export type MeasureProductScaleRequest = {
  imageDataUrl: string;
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
    const body = (await request.json()) as MeasureProductScaleRequest;
    const { imageDataUrl, openaiApiKey } = body;

    if (!imageDataUrl?.trim()) {
      return NextResponse.json(
        { error: "An image data URL is required." },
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

    const measurement = await measureProductOccupancyWithVision(
      apiKey,
      imageDataUrl.trim(),
    );

    return NextResponse.json({ measurement });
  } catch (error) {
    console.error("[measure-product-scale] failed", ensureError(error).message);
    return Response.json(
      { error: ensureError(error).message },
      { status: 500 },
    );
  }
}
