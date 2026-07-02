import { requireApiAuth } from "@/lib/apiAuth.server";
import { analyzeProductGroups } from "@/lib/productGroupDetection";
import type { ProductDetectionMode } from "@/lib/campaignGeneration";
import type { ProductImage } from "@/lib/productMemory";
import { ensureError } from "@/lib/ensureError";
import { resolveGeminiKey, resolveOpenAiKey } from "@/lib/visionProviderUtils";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export type AnalyzeProductGroupsRequest = {
  images?: ProductImage[];
  apiKey?: string;
  geminiApiKey?: string;
  productUrl?: string;
  productDetection?: ProductDetectionMode;
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as AnalyzeProductGroupsRequest;
    const images = Array.isArray(body.images) ? body.images : [];

    if (images.length === 0) {
      return NextResponse.json(
        { error: "At least one product image is required." },
        { status: 400 },
      );
    }

    const result = await analyzeProductGroups({
      images,
      apiKey: resolveOpenAiKey(body.apiKey) ?? undefined,
      geminiApiKey: resolveGeminiKey(body.geminiApiKey) ?? undefined,
      productUrl: body.productUrl?.trim(),
      productDetection: body.productDetection,
    });

    return NextResponse.json(result);
  } catch (error) {
    const err = ensureError(error);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
