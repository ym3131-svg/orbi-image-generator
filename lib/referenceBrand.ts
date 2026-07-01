import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { EMPTY_REFERENCE_MATERIAL_PROFILE } from "@/lib/referenceMaterialProfile";
import type { ReferenceMaterialProfile } from "@/lib/referenceMaterialProfile";
import { EMPTY_PHOTOGRAPHY_PROFILE } from "@/lib/photographyProfile";
import type { PhotographyProfile } from "@/lib/photographyProfile";
import type { ReferenceMaterialVisionResult } from "@/lib/referenceMaterialVision";
import type { VisualDnaStyle } from "@/lib/visualDna";
import { EMPTY_VISUAL_DNA_STYLE } from "@/lib/visualDna";

export type CampaignReferenceBrand = {
  websiteUrl: string;
  brandName: string;
  referenceImages: CreativeReferenceImage[];
  imageCount: number;
  style: VisualDnaStyle;
  referenceMaterialProfile: ReferenceMaterialProfile;
  photographyProfile: PhotographyProfile;
  confidenceScore: number;
  analyzedAt: number;
  brandDnaAvailable: boolean;
  referenceDnaAvailable: boolean;
  analysisWarning?: string;
};

export const REFERENCE_BRAND_EXAMPLES = [
  { name: "Aesop", url: "https://www.aesop.com" },
  { name: "Loewe", url: "https://www.loewe.com" },
  { name: "COS", url: "https://www.cos.com" },
  { name: "Jil Sander", url: "https://www.jilsander.com" },
] as const;

export function normalizeReferenceBrandWebsiteUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function brandNameFromUrl(url: string): string {
  const trimmed = normalizeReferenceBrandWebsiteUrl(url);
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    const segment = parsed.hostname.replace(/^www\./, "").split(".")[0] ?? "";
    if (!segment) return "";
    return segment.charAt(0).toUpperCase() + segment.slice(1);
  } catch {
    return "";
  }
}

export function createCampaignReferenceBrand(input: {
  websiteUrl: string;
  brandName: string;
  referenceImages: CreativeReferenceImage[];
  visionAnalysis?: ReferenceMaterialVisionResult | null;
  brandDnaAvailable: boolean;
  referenceDnaAvailable?: boolean;
  analysisWarning?: string;
}): CampaignReferenceBrand {
  const analyzedAt = Date.now();

  return {
    websiteUrl: input.websiteUrl.trim(),
    brandName: input.brandName.trim(),
    referenceImages: input.referenceImages,
    imageCount: input.referenceImages.length,
    style: input.visionAnalysis?.style ?? { ...EMPTY_VISUAL_DNA_STYLE },
    referenceMaterialProfile:
      input.visionAnalysis?.referenceMaterialProfile ??
      { ...EMPTY_REFERENCE_MATERIAL_PROFILE },
    photographyProfile:
      input.visionAnalysis?.photographyProfile ??
      { ...EMPTY_PHOTOGRAPHY_PROFILE },
    confidenceScore: input.visionAnalysis?.confidenceScore ?? 0,
    analyzedAt,
    brandDnaAvailable: input.brandDnaAvailable,
    referenceDnaAvailable: input.referenceDnaAvailable === true,
    analysisWarning: input.analysisWarning,
  };
}

export function referenceBrandSummary(brand: CampaignReferenceBrand): string {
  return brand.brandName;
}

export function logReferenceBrandRemoved(): void {
  console.log("[reference-brand] removed");
}

export type ClearedCampaignReferenceBrandState = {
  referenceBrandUrl: string;
  referenceBrand: null;
};

export function clearedCampaignReferenceBrandState(): ClearedCampaignReferenceBrandState {
  return {
    referenceBrandUrl: "",
    referenceBrand: null,
  };
}
