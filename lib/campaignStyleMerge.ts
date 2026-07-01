import type { StyleMergeInfluence } from "@/lib/campaignGeneration";
import type { CampaignReferenceBrand } from "@/lib/referenceBrand";
import {
  buildVisualDnaPromptSection,
  createAnalyzedVisualAnalysis,
  totalVisualDnaWeight,
  type VisualDnaReference,
} from "@/lib/visualDna";

function scaleWorkspaceReferences(
  references: VisualDnaReference[],
  targetTotal: number,
): VisualDnaReference[] {
  if (references.length === 0 || targetTotal <= 0) return [];

  const total = totalVisualDnaWeight(references) || 100;
  return references.map((reference) => ({
    ...reference,
    weight: Math.max(1, Math.round((reference.weight / total) * targetTotal)),
  }));
}

function referenceBrandToVisualDnaReference(
  brand: CampaignReferenceBrand,
  weight: number,
): VisualDnaReference {
  return {
    id: `campaign-reference-brand-${brand.brandName.toLowerCase().replace(/\s+/g, "-")}`,
    url: brand.websiteUrl,
    brandName: brand.brandName,
    weight,
    ...brand.style,
    referenceMaterialProfile: brand.referenceMaterialProfile,
    photographyProfile: brand.photographyProfile,
    analysis: createAnalyzedVisualAnalysis(
      brand.confidenceScore,
      brand.analyzedAt,
    ),
  };
}

export function buildCampaignStyleMergePrompt(input: {
  workspaceName: string;
  workspaceReferences: VisualDnaReference[];
  referenceBrand: CampaignReferenceBrand | null;
  styleMergeInfluence: StyleMergeInfluence;
  omitComposition?: boolean;
}): string {
  const referenceInfluence = input.referenceBrand ? input.styleMergeInfluence : 0;
  const workspaceInfluence = 100 - referenceInfluence;

  const merged: VisualDnaReference[] = [];

  if (workspaceInfluence > 0 && input.workspaceReferences.length > 0) {
    merged.push(
      ...scaleWorkspaceReferences(
        input.workspaceReferences,
        workspaceInfluence,
      ),
    );
  }

  if (referenceInfluence > 0 && input.referenceBrand) {
    merged.push(
      referenceBrandToVisualDnaReference(
        input.referenceBrand,
        referenceInfluence,
      ),
    );
  }

  if (merged.length === 0) return "";

  const header = input.referenceBrand
    ? [
        `STYLE MERGE — ${input.workspaceName} (${workspaceInfluence}%) + ${input.referenceBrand.brandName} (${referenceInfluence}%).`,
        `Generation combines workspace brand DNA, reference brand DNA, and campaign reference images when provided.`,
        `Goal: "${input.workspaceName} product photographed like ${input.referenceBrand.brandName}."`,
      ].join(" ")
    : `WORKSPACE BRAND DNA (${input.workspaceName}). Campaign reference images add scene-specific HOW guidance when provided.`;

  const body = buildVisualDnaPromptSection(merged, {
    omitComposition: input.omitComposition,
  });
  if (!body.trim()) return header;

  return `${header}\n\n${body}`;
}

export function hasCampaignStyleMerge(input: {
  workspaceReferences: VisualDnaReference[];
  referenceBrand: CampaignReferenceBrand | null;
}): boolean {
  return (
    input.workspaceReferences.length > 0 || input.referenceBrand !== null
  );
}
