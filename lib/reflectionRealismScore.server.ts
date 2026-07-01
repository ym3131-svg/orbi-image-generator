import type { ReferenceReflectionDna } from "@/lib/referenceReflectionDna";
import { formatReferenceReflectionDnaLines } from "@/lib/referenceReflectionDna";
import type { ProductSurfaceDna } from "@/lib/productSurfaceDna";
import {
  formatProductSurfaceDnaLines,
  hasProductSurfaceDna,
} from "@/lib/productSurfaceDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeReflectionRealismScore,
  type ReflectionRealismScore,
} from "@/lib/reflectionRealismScore";

type VisionReflectionPayload = {
  overallScore?: number;
  highlightConsistency?: number;
  reflectionColorConsistency?: number;
  specularPlacementConsistency?: number;
  environmentalReflectionConsistency?: number;
  surfaceRealism?: number;
  detectedReflection?: {
    reflectionStyle?: string;
    highlightShape?: string;
    specularStrength?: string;
    ambientBounce?: string;
    environmentalColor?: string;
  };
  issues?: string[] | string;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

function parseVisionPayload(content: string): VisionReflectionPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;
  return JSON.parse(jsonText) as VisionReflectionPayload;
}

function buildReflectionRealismPrompt(
  referenceReflectionDna: ReferenceReflectionDna,
  productSurfaceDna?: ProductSurfaceDna | null,
): string {
  const referenceLines = formatReferenceReflectionDnaLines(
    referenceReflectionDna,
  );
  const surfaceLines =
    productSurfaceDna && hasProductSurfaceDna(productSurfaceDna)
      ? formatProductSurfaceDnaLines(productSurfaceDna)
      : [];

  return `Evaluate whether reflective product surfaces in the generated image appear physically photographed in the reference environment — not composited with studio or neutral reflections.

Reference reflection target:
${referenceLines.map((line) => `- ${line}`).join("\n")}
${
  surfaceLines.length > 0
    ? `\nProduct surface materials:\n${surfaceLines.map((line) => `- ${line}`).join("\n")}`
    : ""
}

Score 0-100 how well the generated image matches the reference reflection behavior for:
- highlight consistency
- reflection color (environmental color pickup)
- specular placement
- environmental reflections
- surface realism (metal, pearl, gemstone, glass behavior)

Also detect the reflection behavior visible on the product in the generated image.

Return strict JSON:
{
  "overallScore": 72,
  "highlightConsistency": 70,
  "reflectionColorConsistency": 68,
  "specularPlacementConsistency": 74,
  "environmentalReflectionConsistency": 71,
  "surfaceRealism": 69,
  "detectedReflection": {
    "reflectionStyle": "Neutral",
    "highlightShape": "Hard",
    "specularStrength": "High",
    "ambientBounce": "None",
    "environmentalColor": "Neutral"
  },
  "issues": ["metal reflects studio instead of environment", "pearls lack ambient color"]
}

Use concise categorical values for detectedReflection (e.g. "Soft warm", "Controlled", "Medium", "Brown").`;
}

export async function scoreReflectionRealismWithVision(
  apiKey: string,
  generatedImageSrc: string,
  referenceReflectionDna: ReferenceReflectionDna,
  productSurfaceDna?: ProductSurfaceDna | null,
): Promise<ReflectionRealismScore> {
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
            "You evaluate reflection and surface realism between a reference scene and a generated product photograph. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: buildReflectionRealismPrompt(
                referenceReflectionDna,
                productSurfaceDna,
              ),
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
        `Reflection realism scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Reflection realism scoring returned no result.");
  }

  const parsed = parseVisionPayload(content);
  const normalized = normalizeReflectionRealismScore({
    ...parsed,
    scoredAt: Date.now(),
  });

  if (!normalized) {
    throw new Error("Reflection realism scoring returned invalid score data.");
  }

  return normalized;
}
