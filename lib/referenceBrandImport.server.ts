import {
  finalizeCreativeReferences,
  tagBrandImportImages,
  type CreativeReferenceImage,
} from "@/lib/creativeReferences";
import { ensureError } from "@/lib/ensureError";
import {
  downloadReferenceBrandImages,
  referenceBrandSlug,
} from "@/lib/referenceBrandImageStorage";
import type { ReferenceDna } from "@/lib/referenceDna";
import {
  analyzeCreativeReferencesWithGeminiVision,
  analyzeCreativeReferencesWithVision,
} from "@/lib/referenceDnaAnalysis";
import { rankReferenceImages } from "@/lib/referenceImageRanking";
import {
  analyzeReferenceImagesWithGeminiVision,
  analyzeReferenceImagesWithVision,
  type ReferenceMaterialVisionResult,
} from "@/lib/referenceMaterialVision";
import { normalizeScrapeUrl } from "@/lib/scrapeFetch";
import { scrapeReferenceWebsite } from "@/lib/referenceWebsiteScraper";
import { resolveGeminiKey, resolveOpenAiKey } from "@/lib/visionProviderUtils";
import { formatReferenceBrandAnalysisWarning } from "@/lib/referenceBrandAnalysisWarning";

export type AcquiredReferenceBrandImages = {
  websiteUrl: string;
  brandName: string;
  brandSlug: string;
  referenceImages: CreativeReferenceImage[];
  rankedImageUrls: string[];
};

export async function acquireReferenceBrandImagesFromUrl(input: {
  websiteUrl: string;
  brandName: string;
}): Promise<AcquiredReferenceBrandImages> {
  const websiteUrl = normalizeScrapeUrl(input.websiteUrl);
  const brandName = input.brandName.trim();

  console.log("[reference-brand] fetch started", websiteUrl);

  const scraped = await scrapeReferenceWebsite(websiteUrl);
  const rankedImages = rankReferenceImages(scraped.images);

  console.log("[reference-brand] images extracted", rankedImages.length);

  if (rankedImages.length === 0) {
    throw new Error(
      "No suitable product or object images were found on this website.",
    );
  }

  const brandSlug = referenceBrandSlug(brandName, websiteUrl);
  const downloaded = await downloadReferenceBrandImages(brandSlug, rankedImages);
  const referenceImages = finalizeCreativeReferences(
    tagBrandImportImages(downloaded),
  );

  if (referenceImages.length === 0) {
    throw new Error("Could not download any reference brand images.");
  }

  return {
    websiteUrl,
    brandName,
    brandSlug,
    referenceImages,
    rankedImageUrls: rankedImages.map((image) => image.url),
  };
}

async function tryOpenAiThenGemini<T>(input: {
  openAiKey?: string | null;
  geminiKey?: string | null;
  label: string;
  runOpenAi: (apiKey: string) => Promise<T>;
  runGemini: (apiKey: string) => Promise<T>;
}): Promise<{ result: T | null; provider: "openai" | "gemini" | null; error?: Error }> {
  const openAiKey = input.openAiKey?.trim();
  const geminiKey = input.geminiKey?.trim();

  if (openAiKey) {
    try {
      console.log(`[brand-dna] openai start`, input.label);
      const result = await input.runOpenAi(openAiKey);
      console.log(`[brand-dna] openai complete`, input.label);
      return { result, provider: "openai" };
    } catch (error) {
      const err = ensureError(error);
      console.log(`[brand-dna] openai failed`, input.label, err.message);

      if (geminiKey) {
        try {
          console.log(`[brand-dna] gemini start`, input.label);
          const result = await input.runGemini(geminiKey);
          console.log(`[brand-dna] gemini complete`, input.label);
          return { result, provider: "gemini" };
        } catch (geminiError) {
          console.log(
            `[brand-dna] gemini failed`,
            input.label,
            ensureError(geminiError).message,
          );
          return { result: null, provider: null, error: ensureError(geminiError) };
        }
      }

      return { result: null, provider: null, error: err };
    }
  }

  if (geminiKey) {
    try {
      console.log(`[brand-dna] gemini start`, input.label);
      const result = await input.runGemini(geminiKey);
      console.log(`[brand-dna] gemini complete`, input.label);
      return { result, provider: "gemini" };
    } catch (error) {
      const err = ensureError(error);
      console.log(`[brand-dna] gemini failed`, input.label, err.message);
      return { result: null, provider: null, error: err };
    }
  }

  return {
    result: null,
    provider: null,
    error: new Error("No vision provider API key is configured."),
  };
}

export async function tryAnalyzeReferenceBrandVision(input: {
  openaiApiKey?: string | null;
  geminiApiKey?: string | null;
  imageUrls: string[];
  referenceImages: CreativeReferenceImage[];
  websiteUrl: string;
  brandName: string;
}): Promise<{
  vision: ReferenceMaterialVisionResult | null;
  brandDnaAvailable: boolean;
  analysisWarning?: string;
}> {
  console.log("[brand-dna] analysis start", {
    websiteUrl: input.websiteUrl,
    brandName: input.brandName,
    imageUrlCount: input.imageUrls.length,
    referenceImageCount: input.referenceImages.length,
  });

  const openAiKey = resolveOpenAiKey(input.openaiApiKey);
  const geminiKey = resolveGeminiKey(input.geminiApiKey);

  if (!openAiKey && !geminiKey) {
    console.log("[brand-dna] analysis skipped — no provider keys");
    return {
      vision: null,
      brandDnaAvailable: false,
      analysisWarning: formatReferenceBrandAnalysisWarning(
        new Error("OpenAI API key is not configured."),
      ),
    };
  }

  const attempt = await tryOpenAiThenGemini({
    openAiKey,
    geminiKey,
    label: "brand-dna analysis",
    runOpenAi: (apiKey) =>
      analyzeReferenceImagesWithVision(
        apiKey,
        input.imageUrls,
        input.websiteUrl,
        input.brandName,
        input.referenceImages,
      ),
    runGemini: (apiKey) =>
      analyzeReferenceImagesWithGeminiVision(
        apiKey,
        input.imageUrls,
        input.websiteUrl,
        input.brandName,
        input.referenceImages,
      ),
  });

  if (attempt.result) {
    console.log("[brand-dna] save", {
      provider: attempt.provider,
      confidenceScore: attempt.result.confidenceScore,
    });
    return {
      vision: attempt.result,
      brandDnaAvailable: true,
    };
  }

  console.log("[brand-dna] save", {
    provider: null,
    brandDnaAvailable: false,
    error: attempt.error?.message,
  });

  return {
    vision: null,
    brandDnaAvailable: false,
    analysisWarning: formatReferenceBrandAnalysisWarning(
      attempt.error ?? new Error("Reference brand analysis failed."),
    ),
  };
}

export async function tryAnalyzeReferenceDnaFromImages(input: {
  openaiApiKey?: string | null;
  geminiApiKey?: string | null;
  referenceImages: CreativeReferenceImage[];
}): Promise<{
  referenceDna: ReferenceDna | null;
  referenceDnaAvailable: boolean;
}> {
  const openAiKey = resolveOpenAiKey(input.openaiApiKey);
  const geminiKey = resolveGeminiKey(input.geminiApiKey);

  if (!openAiKey && !geminiKey) {
    return { referenceDna: null, referenceDnaAvailable: false };
  }

  const attempt = await tryOpenAiThenGemini({
    openAiKey,
    geminiKey,
    label: "reference-dna analysis",
    runOpenAi: (apiKey) =>
      analyzeCreativeReferencesWithVision(apiKey, input.referenceImages),
    runGemini: (apiKey) =>
      analyzeCreativeReferencesWithGeminiVision(apiKey, input.referenceImages),
  });

  return {
    referenceDna: attempt.result,
    referenceDnaAvailable: attempt.result !== null,
  };
}
