import { requireApiAuth } from "@/lib/apiAuth.server";
import { NextResponse } from "next/server";

import { ensureError } from "@/lib/ensureError";
import { createCampaignReferenceBrand } from "@/lib/referenceBrand";
import {
  acquireReferenceBrandImagesFromUrl,
  tryAnalyzeReferenceBrandVision,
  tryAnalyzeReferenceDnaFromImages,
} from "@/lib/referenceBrandImport.server";

export type AnalyzeVisualDnaRequest = {
  websiteUrl: string;
  brandName: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
};

export const runtime = "nodejs";

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as AnalyzeVisualDnaRequest;
    const { websiteUrl, brandName, openaiApiKey, geminiApiKey } = body;

    if (!websiteUrl?.trim()) {
      return NextResponse.json(
        { error: "A website URL is required for analysis." },
        { status: 400 },
      );
    }

    if (!brandName?.trim()) {
      return NextResponse.json(
        { error: "A brand name is required for analysis." },
        { status: 400 },
      );
    }

    console.log("[reference-brand] API request received", {
      websiteUrl: websiteUrl.trim(),
      brandName: brandName.trim(),
    });

    const acquired = await acquireReferenceBrandImagesFromUrl({
      websiteUrl: websiteUrl.trim(),
      brandName: brandName.trim(),
    });

    console.log("[reference-brand] analysis started");

    const brandVision = await tryAnalyzeReferenceBrandVision({
      openaiApiKey,
      geminiApiKey,
      imageUrls: acquired.rankedImageUrls,
      referenceImages: acquired.referenceImages,
      websiteUrl: acquired.websiteUrl,
      brandName: acquired.brandName,
    });

    const referenceDnaResult = await tryAnalyzeReferenceDnaFromImages({
      openaiApiKey,
      geminiApiKey,
      referenceImages: acquired.referenceImages,
    });

    const analysisAvailable =
      brandVision.brandDnaAvailable || referenceDnaResult.referenceDnaAvailable;

    const referenceBrand = createCampaignReferenceBrand({
      websiteUrl: acquired.websiteUrl,
      brandName: acquired.brandName,
      referenceImages: acquired.referenceImages,
      visionAnalysis: brandVision.vision,
      brandDnaAvailable: brandVision.brandDnaAvailable,
      referenceDnaAvailable: referenceDnaResult.referenceDnaAvailable,
      analysisWarning: brandVision.analysisWarning,
    });

    console.log("[reference-brand] analysis complete", {
      imageCount: acquired.referenceImages.length,
      brandDnaAvailable: brandVision.brandDnaAvailable,
      referenceDnaAvailable: referenceDnaResult.referenceDnaAvailable,
    });

    return NextResponse.json({
      referenceBrand,
      referenceImages: acquired.referenceImages,
      referenceDna: referenceDnaResult.referenceDna,
      brandDnaAvailable: brandVision.brandDnaAvailable,
      referenceDnaAvailable: referenceDnaResult.referenceDnaAvailable,
      analysisAvailable,
      analysisWarning: brandVision.analysisWarning,
      style: brandVision.vision?.style,
      referenceMaterialProfile: brandVision.vision?.referenceMaterialProfile,
      photographyProfile: brandVision.vision?.photographyProfile,
      confidenceScore: brandVision.vision?.confidenceScore,
      analyzedImageCount: acquired.referenceImages.length,
    });
  } catch (error) {
    const err = ensureError(error);
    console.log("[reference-brand] failed", err.message);

    return Response.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}
