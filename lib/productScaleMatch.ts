import { normalizeReferenceProductOccupancy } from "@/lib/referenceDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";

type ScalePayload = {
  productOccupancyPercent?: unknown;
  confidence?: unknown;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

function parseScalePayload(content: string): ScalePayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as ScalePayload;
}

export type ProductScaleMeasurement = {
  productOccupancyPercent: number;
  confidence: number;
};

export async function measureProductOccupancyWithVision(
  apiKey: string,
  imageDataUrl: string,
): Promise<ProductScaleMeasurement> {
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
            "You estimate product frame occupancy and return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Estimate what percentage of the total image area the primary product or jewelry occupies.

Return JSON:
{
  "productOccupancyPercent": 15,
  "confidence": 80
}

productOccupancyPercent must be an integer 1-95.`,
            },
            {
              type: "image_url",
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
      temperature: 0.1,
    }),
  });

  const payload = (await response.json()) as OpenAiVisionResponse;
  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Product scale measurement failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Product scale measurement returned no result.");
  }

  const parsed = parseScalePayload(content);
  return {
    productOccupancyPercent: normalizeReferenceProductOccupancy(
      parsed.productOccupancyPercent,
    ),
    confidence:
      typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
        ? Math.max(0, Math.min(100, Math.round(parsed.confidence)))
        : 0,
  };
}
