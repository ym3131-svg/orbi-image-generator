import type { VisualDnaReference } from "@/lib/visualDna";
import {
  buildReferencePhotographyProfilesSummary,
  buildVisualDnaPromptSection,
} from "@/lib/visualDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeBrandMatchScore,
  type BrandMatchReferenceInput,
  type BrandMatchScore,
} from "@/lib/brandMatchScore";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_REFERENCE_IMAGES = 4;

type VisionBrandPayload = {
  brandScore?: number;
  compositionScore?: number;
  lightingScore?: number;
  moodScore?: number;
  photographyScore?: number;
  luxuryScore?: number;
  issues?: string[] | string;
};

type OpenAiVisionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: { message?: string };
};

function clampScore(value: unknown, fallback = 0): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeIssues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\n|;+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function parseVisionPayload(content: string): VisionBrandPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as VisionBrandPayload;
}

function guessMimeType(url: string, contentType: string | null): string {
  if (contentType?.startsWith("image/")) {
    return contentType.split(";")[0]?.trim() || "image/jpeg";
  }

  const lower = url.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

async function fetchRemoteImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "image/*",
        "User-Agent":
          "Mozilla/5.0 (compatible; ORBIBrandMatch/1.0; +https://orbi.local)",
      },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });

    if (!response.ok) return null;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    const mimeType = guessMimeType(url, response.headers.get("content-type"));
    return `data:${mimeType};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

function normalizeGeneratedImageSrc(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/")) return trimmed;
  return null;
}

function buildBrandContextText(references: BrandMatchReferenceInput[]): string {
  const visualDna = buildVisualDnaPromptSection(
    references as VisualDnaReference[],
  );
  const photography = buildReferencePhotographyProfilesSummary(
    references as VisualDnaReference[],
  );

  return [visualDna, photography ? `Photography profile: ${photography}` : ""]
    .filter(Boolean)
    .join("\n\n");
}

export async function scoreBrandMatchWithVision(
  apiKey: string,
  generatedImageSrc: string,
  referenceImageUrls: string[],
  references: BrandMatchReferenceInput[],
): Promise<BrandMatchScore> {
  const generatedDataUrl = normalizeGeneratedImageSrc(generatedImageSrc);
  if (!generatedDataUrl) {
    throw new Error("Generated image is not available for brand match scoring.");
  }

  const referenceParts: Array<{ type: "image_url"; image_url: { url: string } }> =
    [];

  for (const url of referenceImageUrls.slice(0, MAX_REFERENCE_IMAGES)) {
    const dataUrl = await fetchRemoteImageAsDataUrl(url);
    if (dataUrl) {
      referenceParts.push({
        type: "image_url",
        image_url: { url: dataUrl },
      });
    }
  }

  if (referenceParts.length === 0) {
    throw new Error("Could not load reference website images for brand scoring.");
  }

  const brandContext = buildBrandContextText(references);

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
            "You evaluate whether a generated image matches a brand's visual identity. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Compare the GENERATED image (last image) against the REFERENCE website images and brand direction below.

Evaluate brand alignment:
- composition
- lighting
- mood
- photography style
- luxury atmosphere

Return JSON:
{
  "brandScore": number,
  "compositionScore": number,
  "lightingScore": number,
  "moodScore": number,
  "photographyScore": number,
  "luxuryScore": number,
  "issues": ["short issue descriptions"]
}

brandScore should reflect overall brand fit from 0-100.
issues examples: "Lighting too flat.", "Background inconsistent with brand.", "Camera angle differs from reference.", "Scene lacks luxury atmosphere."

Brand Visual DNA and Photography Profile:
${brandContext}`,
            },
            ...referenceParts,
            {
              type: "image_url",
              image_url: { url: generatedDataUrl },
            },
          ],
        },
      ],
    }),
  });

  const payload = (await response.json()) as OpenAiVisionResponse;

  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Brand match scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("GPT Vision returned no brand match score.");
  }

  let parsed: VisionBrandPayload;
  try {
    parsed = parseVisionPayload(content);
  } catch {
    throw new Error("GPT Vision returned invalid brand match JSON.");
  }

  const compositionScore = clampScore(parsed.compositionScore);
  const lightingScore = clampScore(parsed.lightingScore);
  const moodScore = clampScore(parsed.moodScore);
  const photographyScore = clampScore(parsed.photographyScore);
  const luxuryScore = clampScore(parsed.luxuryScore);
  const brandScore =
    typeof parsed.brandScore === "number"
      ? clampScore(parsed.brandScore)
      : clampScore(
          Math.round(
            (compositionScore +
              lightingScore +
              moodScore +
              photographyScore +
              luxuryScore) /
              5,
          ),
        );

  const score: BrandMatchScore = {
    brandScore,
    compositionScore,
    lightingScore,
    moodScore,
    photographyScore,
    luxuryScore,
    issues: normalizeIssues(parsed.issues),
    scoredAt: Date.now(),
  };

  return normalizeBrandMatchScore(score) ?? score;
}
