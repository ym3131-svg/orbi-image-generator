import type { ReferenceMaterialProfile } from "@/lib/referenceMaterialProfile";
import type { PhotographyProfile } from "@/lib/photographyProfile";
import type { VisualDnaStyle } from "@/lib/visualDna";
import { importReferenceBrand } from "@/lib/referenceBrandImport";

export type AnalyzeVisualDnaResult = {
  style: VisualDnaStyle;
  referenceMaterialProfile: ReferenceMaterialProfile;
  photographyProfile: PhotographyProfile;
  confidenceScore: number;
  analyzedImageCount: number;
};

/** @deprecated Use importReferenceBrand from @/lib/referenceBrandImport */
export async function analyzeVisualDnaFromWebsite(
  websiteUrl: string,
  brandName: string,
  openaiApiKey?: string,
  geminiApiKey?: string,
): Promise<AnalyzeVisualDnaResult> {
  const result = await importReferenceBrand(
    websiteUrl,
    brandName,
    openaiApiKey,
    geminiApiKey,
  );

  return {
    style: result.referenceBrand.style,
    referenceMaterialProfile: result.referenceBrand.referenceMaterialProfile,
    photographyProfile: result.referenceBrand.photographyProfile,
    confidenceScore: result.referenceBrand.confidenceScore,
    analyzedImageCount: result.referenceImages.length,
  };
}
