import type { ReferenceLightingDna } from "@/lib/referenceLightingDna";
import { formatReferenceLightingDnaLines } from "@/lib/referenceLightingDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeLightingRealismScore,
  type LightingRealismScore,
} from "@/lib/lightingRealismScore";

type VisionLightingPayload = {
  overallScore?: number;
  shadowConsistency?: number;
  reflectionConsistency?: number;
  exposureConsistency?: number;
  depthOfFieldConsistency?: number;
  colorTemperatureConsistency?: number;
  detectedLighting?: {
    lightDirection?: string;
    colorTemperature?: string;
    shadowStrength?: string;
    depthOfField?: string;
    exposure?: string;
    reflectionStyle?: string;
  };
  issues?: string[] | string;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

function parseVisionPayload(content: string): VisionLightingPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;
  return JSON.parse(jsonText) as VisionLightingPayload;
}

function buildLightingRealismPrompt(
  referenceLightingDna: ReferenceLightingDna,
): string {
  const referenceLines = formatReferenceLightingDnaLines(referenceLightingDna);

  return `Evaluate whether the product in the generated image appears physically photographed in the reference lighting environment — not composited or pasted.

Reference lighting target:
${referenceLines.map((line) => `- ${line}`).join("\n")}

Score 0-100 how well the generated image matches the reference lighting for:
- shadow consistency (direction and softness)
- reflection consistency
- exposure consistency
- depth of field consistency
- color temperature consistency

Also detect the lighting visible on the product in the generated image.

Return strict JSON:
{
  "overallScore": 82,
  "shadowConsistency": 80,
  "reflectionConsistency": 78,
  "exposureConsistency": 85,
  "depthOfFieldConsistency": 84,
  "colorTemperatureConsistency": 81,
  "detectedLighting": {
    "lightDirection": "Front",
    "colorTemperature": "Neutral",
    "shadowStrength": "Hard",
    "depthOfField": "Deep",
    "exposure": "Balanced",
    "reflectionStyle": "Neutral"
  },
  "issues": ["shadow direction mismatches reference", "product reflections too flat"]
}

Use concise categorical values for detectedLighting (e.g. "Upper left", "Warm", "Soft", "Shallow").`;
}

export async function scoreLightingRealismWithVision(
  apiKey: string,
  generatedImageSrc: string,
  referenceLightingDna: ReferenceLightingDna,
): Promise<LightingRealismScore> {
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
            "You evaluate lighting realism between a reference lighting setup and a generated product photograph. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: buildLightingRealismPrompt(referenceLightingDna) },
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
        `Lighting realism scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Lighting realism scoring returned no result.");
  }

  const parsed = parseVisionPayload(content);
  const normalized = normalizeLightingRealismScore({
    ...parsed,
    scoredAt: Date.now(),
  });

  if (!normalized) {
    throw new Error("Lighting realism scoring returned invalid score data.");
  }

  return normalized;
}
