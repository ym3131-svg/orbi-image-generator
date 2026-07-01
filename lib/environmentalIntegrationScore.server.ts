import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { resolveCreativeReferenceDataUrls } from "@/lib/creativeReferenceImages";
import type { ReferenceCameraDna } from "@/lib/referenceCameraDna";
import { formatReferenceCameraDnaLines } from "@/lib/referenceCameraDna";
import type { ReferenceLightingDna } from "@/lib/referenceLightingDna";
import { formatReferenceLightingDnaLines } from "@/lib/referenceLightingDna";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeEnvironmentalIntegrationScore,
  type EnvironmentalIntegrationScore,
} from "@/lib/environmentalIntegrationScore";

const MAX_REFERENCE_IMAGES = 4;

type VisionEnvironmentalPayload = {
  overallScore?: number;
  groundingScore?: number;
  contactShadowScore?: number;
  perspectiveScore?: number;
  scaleScore?: number;
  cameraMatchScore?: number;
  physicalPresenceScore?: number;
  detectedIntegration?: {
    cameraDistance?: string;
    productScale?: string;
    perspective?: string;
    crop?: string;
    grounding?: string;
    contactShadow?: string;
  };
  issues?: string[] | string;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

function parseVisionPayload(content: string): VisionEnvironmentalPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;
  return JSON.parse(jsonText) as VisionEnvironmentalPayload;
}

function buildEnvironmentalIntegrationPrompt(input: {
  referenceCameraDna: ReferenceCameraDna;
  referenceLightingDna?: ReferenceLightingDna | null;
  referenceProductOccupancy?: number;
  productLabel?: string;
  productVisualDna?: ProductVisualDna;
}): string {
  const cameraLines = formatReferenceCameraDnaLines(input.referenceCameraDna);
  const lightingLines = input.referenceLightingDna
    ? formatReferenceLightingDnaLines(input.referenceLightingDna)
    : [];
  const productLines: string[] = [];

  if (input.productLabel?.trim()) {
    productLines.push(`Product: ${input.productLabel.trim()}`);
  }
  if (input.productVisualDna?.category.trim()) {
    productLines.push(`Category: ${input.productVisualDna.category.trim()}`);
  }
  if (input.referenceProductOccupancy && input.referenceProductOccupancy > 0) {
    productLines.push(
      `Target product scale: ${input.referenceProductOccupancy}% of frame`,
    );
  }

  return `Evaluate whether the product in the generated image looks physically photographed in the reference scene — not composited, pasted, or floating.

Reference camera target:
${cameraLines.map((line) => `- ${line}`).join("\n")}
${
  lightingLines.length > 0
    ? `\nReference lighting context:\n${lightingLines.map((line) => `- ${line}`).join("\n")}`
    : ""
}
${
  productLines.length > 0
    ? `\nProduct context:\n${productLines.map((line) => `- ${line}`).join("\n")}`
    : ""
}

Compare the generated image against the creative reference images provided.

Score 0-100 how well the generated image achieves physical scene integration:
- groundingScore (object appears grounded on surface)
- contactShadowScore (contact shadow exists and matches scene)
- perspectiveScore (perspective matches reference scene)
- scaleScore (product scale in frame matches reference)
- cameraMatchScore (camera distance, angle, crop match reference)
- physicalPresenceScore (product does not float or look pasted)

Also detect the camera and integration visible in the generated image.

Return strict JSON:
{
  "overallScore": 78,
  "groundingScore": 80,
  "contactShadowScore": 72,
  "perspectiveScore": 76,
  "scaleScore": 74,
  "cameraMatchScore": 79,
  "physicalPresenceScore": 77,
  "detectedIntegration": {
    "cameraDistance": "Medium",
    "productScale": "Large in frame",
    "perspective": "Front",
    "crop": "Centered catalog",
    "grounding": "Floating",
    "contactShadow": "Missing"
  },
  "issues": ["product too large in frame", "missing contact shadow", "perspective mismatch"]
}

Use concise categorical values for detectedIntegration.`;
}

export async function scoreEnvironmentalIntegrationWithVision(
  apiKey: string,
  generatedImageSrc: string,
  creativeReferences: CreativeReferenceImage[],
  referenceCameraDna: ReferenceCameraDna,
  referenceLightingDna?: ReferenceLightingDna | null,
  referenceProductOccupancy?: number,
  productLabel?: string,
  productVisualDna?: ProductVisualDna,
): Promise<EnvironmentalIntegrationScore> {
  const referenceDataUrls = (
    await resolveCreativeReferenceDataUrls(
      creativeReferences.slice(0, MAX_REFERENCE_IMAGES),
    )
  ).slice(0, MAX_REFERENCE_IMAGES);

  const imageParts = [
    {
      type: "text" as const,
      text: buildEnvironmentalIntegrationPrompt({
        referenceCameraDna,
        referenceLightingDna,
        referenceProductOccupancy,
        productLabel,
        productVisualDna,
      }),
    },
    {
      type: "text" as const,
      text: "GENERATED IMAGE (evaluate this):",
    },
    {
      type: "image_url" as const,
      image_url: { url: generatedImageSrc },
    },
  ];

  if (referenceDataUrls.length > 0) {
    imageParts.push({
      type: "text" as const,
      text: "CREATIVE REFERENCE IMAGES (target camera and integration):",
    });
    for (const dataUrl of referenceDataUrls) {
      imageParts.push({
        type: "image_url" as const,
        image_url: { url: dataUrl },
      });
    }
  }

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
            "You evaluate whether a generated product photograph looks physically integrated into a reference scene. Return strict JSON only.",
        },
        {
          role: "user",
          content: imageParts,
        },
      ],
      temperature: 0.2,
    }),
  });

  const payload = (await response.json()) as OpenAiVisionResponse;
  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Environmental integration scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Environmental integration scoring returned no result.");
  }

  const parsed = parseVisionPayload(content);
  const normalized = normalizeEnvironmentalIntegrationScore({
    ...parsed,
    scoredAt: Date.now(),
  });

  if (!normalized) {
    throw new Error(
      "Environmental integration scoring returned invalid score data.",
    );
  }

  return normalized;
}
