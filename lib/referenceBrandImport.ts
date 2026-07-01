import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { ensureError } from "@/lib/ensureError";
import type { ReferenceDna } from "@/lib/referenceDna";
import type { CampaignReferenceBrand } from "@/lib/referenceBrand";
import { normalizeReferenceBrandWebsiteUrl } from "@/lib/referenceBrand";
import type { ReferenceMaterialVisionResult } from "@/lib/referenceMaterialVision";
import { formatReferenceBrandAnalysisWarning } from "@/lib/referenceBrandAnalysisWarning";

export { formatReferenceBrandAnalysisWarning };

export type ReferenceBrandImportResult = {
  referenceBrand: CampaignReferenceBrand;
  referenceImages: CreativeReferenceImage[];
  referenceDna: ReferenceDna | null;
  brandDnaAvailable: boolean;
  referenceDnaAvailable: boolean;
  analysisAvailable: boolean;
  analysisWarning?: string;
};

export async function importReferenceBrand(
  websiteUrl: string,
  brandName: string,
  openaiApiKey?: string,
  geminiApiKey?: string,
): Promise<ReferenceBrandImportResult> {
  const normalizedUrl = normalizeReferenceBrandWebsiteUrl(websiteUrl);
  const resolvedBrandName = brandName.trim();

  if (!normalizedUrl) {
    throw new Error("A website URL is required for reference brand import.");
  }

  if (!resolvedBrandName) {
    throw new Error("A brand name is required for reference brand import.");
  }

  console.log("[reference-brand] starting import", {
    websiteUrl: normalizedUrl,
    brandName: resolvedBrandName,
  });

  console.log("[reference-brand] API called", "/api/analyze-visual-dna");

  const response = await fetch("/api/analyze-visual-dna", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      websiteUrl: normalizedUrl,
      brandName: resolvedBrandName,
      openaiApiKey: openaiApiKey?.trim() || undefined,
      geminiApiKey: geminiApiKey?.trim() || undefined,
    }),
  });

  const data = (await response.json()) as {
    referenceBrand?: CampaignReferenceBrand;
    referenceImages?: CreativeReferenceImage[];
    referenceDna?: ReferenceDna | null;
    brandDnaAvailable?: boolean;
    referenceDnaAvailable?: boolean;
    analysisAvailable?: boolean;
    analysisWarning?: string;
    error?: string;
  };

  console.log("[brand-dna] frontend update", {
    ok: response.ok,
    status: response.status,
    imageCount: data.referenceImages?.length ?? 0,
    brandDnaAvailable: data.referenceBrand?.brandDnaAvailable === true,
    referenceDnaAvailable: data.referenceBrand?.referenceDnaAvailable === true,
    analysisWarning: data.analysisWarning ?? null,
  });

  if (!response.ok) {
    console.log("[reference-brand] failed", data.error ?? response.statusText);
    throw new Error(data.error ?? "Reference brand import failed.");
  }

  const referenceImages = data.referenceImages ?? [];
  if (referenceImages.length === 0) {
    throw new Error(
      data.error ?? "Reference brand import completed without any images.",
    );
  }

  if (!data.referenceBrand) {
    throw new Error("Reference brand import completed without brand data.");
  }

  return {
    referenceBrand: data.referenceBrand,
    referenceImages,
    referenceDna: data.referenceDna ?? null,
    brandDnaAvailable: data.referenceBrand.brandDnaAvailable === true,
    referenceDnaAvailable: data.referenceBrand.referenceDnaAvailable === true,
    analysisAvailable: data.analysisAvailable === true,
    analysisWarning: data.analysisWarning,
  };
}

/** @deprecated Use importReferenceBrand */
export async function importReferenceBrandFromWebsite(
  websiteUrl: string,
  brandName: string,
  openaiApiKey?: string,
  geminiApiKey?: string,
): Promise<ReferenceBrandImportResult> {
  return importReferenceBrand(
    websiteUrl,
    brandName,
    openaiApiKey,
    geminiApiKey,
  );
}

export type AnalyzeVisualDnaResult = ReferenceMaterialVisionResult & {
  analyzedImageCount: number;
};
