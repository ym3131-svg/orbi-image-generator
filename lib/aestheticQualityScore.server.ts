import type { CampaignPromptStrategy } from "@/lib/campaignPromptStrategy";
import { influenceTierLabel } from "@/lib/campaignPromptStrategy";
import {
  normalizeAestheticQualityScore,
  type AestheticQualityScore,
} from "@/lib/aestheticQualityScore";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";

type VisionAestheticPayload = {
  overallScore?: number;
  compositionQuality?: number;
  visualBalance?: number;
  cropQuality?: number;
  productScaleScore?: number;
  sceneCoherence?: number;
  commercialUsability?: number;
  editorialFeel?: number;
  lightingConsistency?: number;
  referenceSimilarity?: string;
  issues?: string[] | string;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

function parseVisionPayload(content: string): VisionAestheticPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;
  return JSON.parse(jsonText) as VisionAestheticPayload;
}

function buildAestheticQualityPrompt(input: {
  strategy: CampaignPromptStrategy;
  referenceStyling?: string;
  referenceColorPalette?: string;
}): string {
  const { strategy } = input;

  return `Evaluate the aesthetic and commercial quality of this campaign product photograph.

Context: Variation mode — the image should NOT copy a reference layout exactly, but must still look like a real professional product photograph suitable for a high-end campaign.

Target reference similarity: ${influenceTierLabel(strategy.compositionInfluence)} (composition influence ${strategy.referenceStrengthPercent}%).

Reference styling cues:
${input.referenceStyling?.trim() ? `- ${input.referenceStyling.trim()}` : "- editorial product campaign"}
${input.referenceColorPalette?.trim() ? `- Color palette: ${input.referenceColorPalette.trim()}` : ""}

Score 0-100:
- compositionQuality (coherent framing, not awkward)
- visualBalance (hierarchy, negative space, product placement)
- cropQuality (intentional crop, not accidental)
- productScaleScore (believable scale in frame)
- sceneCoherence (props, environment, styling work together)
- commercialUsability (ready for brand campaign use)
- editorialFeel (luxury/editorial vs catalog/plain)
- lightingConsistency (realistic, consistent shadows and exposure)

Also estimate referenceSimilarity as "Low", "Medium", or "High" based on how closely the composition appears copied from a typical reference layout.

Penalize heavily:
- plain catalog backgrounds
- floating products
- awkward crop or centering
- inconsistent lighting
- artificial AI render look
- random incoherent scenes
- weak visual hierarchy

Return strict JSON:
{
  "overallScore": 78,
  "compositionQuality": 80,
  "visualBalance": 76,
  "cropQuality": 74,
  "productScaleScore": 79,
  "sceneCoherence": 77,
  "commercialUsability": 75,
  "editorialFeel": 82,
  "lightingConsistency": 81,
  "referenceSimilarity": "Low",
  "issues": ["product too centered", "background too plain"]
}`;
}

export async function scoreAestheticQualityWithVision(
  apiKey: string,
  generatedImageSrc: string,
  promptStrategy: CampaignPromptStrategy,
  referenceStyling?: string,
  referenceColorPalette?: string,
): Promise<AestheticQualityScore> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: PRODUCT_VISION_MODEL,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You evaluate commercial aesthetic quality of product campaign photography. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: buildAestheticQualityPrompt({
                strategy: promptStrategy,
                referenceStyling,
                referenceColorPalette,
              }),
            },
            {
              type: "image_url",
              image_url: { url: generatedImageSrc },
            },
          ],
        },
      ],
      temperature: 0.2,
    }),
  });

  const payload = (await response.json()) as OpenAiVisionResponse;
  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Aesthetic quality scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Aesthetic quality scoring returned no result.");
  }

  const parsed = parseVisionPayload(content);
  const normalized = normalizeAestheticQualityScore({
    ...parsed,
    scoredAt: Date.now(),
  });

  if (!normalized) {
    throw new Error("Aesthetic quality scoring returned invalid score data.");
  }

  return normalized;
}
