import type { ProductImage } from "@/lib/productMemory";
import { readLocalImageAsDataUrl } from "@/lib/productImageStorage";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeProductMatchScore,
  type ProductMatchScore,
} from "@/lib/productMatchScore";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type VisionMatchPayload = {
  overallScore?: number;
  realismScore?: number;
  silhouetteScore?: number;
  materialScore?: number;
  colorScore?: number;
  featureScore?: number;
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

function parseVisionPayload(content: string): VisionMatchPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as VisionMatchPayload;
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
          "Mozilla/5.0 (compatible; ORBIProductMatch/1.0; +https://orbi.local)",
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

async function sourceImageToDataUrl(image: ProductImage): Promise<string | null> {
  if (image.localPath) {
    const local = await readLocalImageAsDataUrl(image.localPath);
    if (local) return local;
  }

  if (image.url.trim()) {
    if (image.url.startsWith("data:image/")) {
      return image.url;
    }

    if (image.url.startsWith("/")) {
      return readLocalImageAsDataUrl(image.url);
    }

    return fetchRemoteImageAsDataUrl(image.url);
  }

  return null;
}

function normalizeGeneratedImageSrc(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/")) return trimmed;
  return null;
}

async function sourceImagesToDataUrls(
  images: ProductImage[],
): Promise<string[]> {
  const resolved: string[] = [];

  for (const image of images) {
    const dataUrl = await sourceImageToDataUrl(image);
    if (dataUrl) resolved.push(dataUrl);
  }

  return resolved;
}

function buildVisionScore(
  parsed: VisionMatchPayload,
  options?: { includeRealism?: boolean },
): ProductMatchScore {
  const silhouetteScore = clampScore(parsed.silhouetteScore);
  const materialScore = clampScore(parsed.materialScore);
  const colorScore = clampScore(parsed.colorScore);
  const featureScore = clampScore(parsed.featureScore);
  const overallScore =
    typeof parsed.overallScore === "number"
      ? clampScore(parsed.overallScore)
      : clampScore(
          Math.round(
            (silhouetteScore + materialScore + colorScore + featureScore) / 4,
          ),
        );

  const score: ProductMatchScore = {
    overallScore,
    realismScore:
      options?.includeRealism && typeof parsed.realismScore === "number"
        ? clampScore(parsed.realismScore)
        : undefined,
    silhouetteScore,
    materialScore,
    colorScore,
    featureScore,
    issues: normalizeIssues(parsed.issues),
    scoredAt: Date.now(),
  };

  return normalizeProductMatchScore(score) ?? score;
}

export async function scoreProductPhotographyWithVision(
  apiKey: string,
  referenceImages: ProductImage[],
  generatedImageSrc: string,
  options?: { preserveFeatures?: string[] },
): Promise<ProductMatchScore> {
  const referenceDataUrls = await sourceImagesToDataUrls(referenceImages);
  const generatedDataUrl = normalizeGeneratedImageSrc(generatedImageSrc);

  if (referenceDataUrls.length === 0) {
    throw new Error("Could not load reference product images.");
  }

  if (!generatedDataUrl) {
    throw new Error("Generated image is not available for product match scoring.");
  }

  const preserveFeatures = (options?.preserveFeatures ?? [])
    .map((feature) => feature.trim())
    .filter(Boolean);

  const preserveContext =
    preserveFeatures.length > 0
      ? `\n\nFeatures that must be preserved:\n${preserveFeatures.map((feature) => `- ${feature}`).join("\n")}`
      : "";

  const imageParts = [
    ...referenceDataUrls.map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
    {
      type: "image_url" as const,
      image_url: { url: generatedDataUrl },
    },
  ];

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
            "You compare product photography fidelity between reference images and a generated photograph. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Compare the REFERENCE product images (all images except the last) with the GENERATED photograph (last image).

Evaluate product similarity separately from photographic realism.

Product similarity (overallScore):
- silhouette preservation
- proportions
- construction
- materials
- colors
- distinguishing features

Realism (realismScore):
- looks like a real camera photograph
- natural lighting and shadows
- believable materials and textures
- no obvious AI artifacts, compositing, cutout edges, or background removal

Score each dimension from 0-100.
overallScore must reflect product similarity only — not scene quality or realism.
realismScore must reflect photographic realism only — not product similarity.

Return JSON:
{
  "overallScore": number,
  "realismScore": number,
  "silhouetteScore": number,
  "materialScore": number,
  "colorScore": number,
  "featureScore": number,
  "issues": ["short issue descriptions"]
}

issues should list concrete drifts such as "metal finish slightly brighter" or "visible cutout halo".
Ignore background and lighting differences unless they change product appearance.${preserveContext}`,
            },
            ...imageParts,
          ],
        },
      ],
    }),
  });

  const payload = (await response.json()) as OpenAiVisionResponse;

  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Product photography scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("GPT Vision returned no product photography score.");
  }

  let parsed: VisionMatchPayload;
  try {
    parsed = parseVisionPayload(content);
  } catch {
    throw new Error("GPT Vision returned invalid product photography JSON.");
  }

  return buildVisionScore(parsed, { includeRealism: true });
}

export async function scoreProductMatchWithVision(
  apiKey: string,
  sourceImage: ProductImage,
  generatedImageSrc: string,
  options?: { preserveFeatures?: string[] },
): Promise<ProductMatchScore> {
  const sourceDataUrl = await sourceImageToDataUrl(sourceImage);
  const generatedDataUrl = normalizeGeneratedImageSrc(generatedImageSrc);

  if (!sourceDataUrl) {
    throw new Error("Could not load the primary source product image.");
  }

  if (!generatedDataUrl) {
    throw new Error("Generated image is not available for product match scoring.");
  }

  const preserveFeatures = (options?.preserveFeatures ?? [])
    .map((feature) => feature.trim())
    .filter(Boolean);

  const preserveContext =
    preserveFeatures.length > 0
      ? `\n\nFeatures that must be preserved:\n${preserveFeatures.map((feature) => `- ${feature}`).join("\n")}`
      : "";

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
            "You compare product preservation between a source reference image and a generated image. Return strict JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Compare the SOURCE product image (first) with the GENERATED image (second).

Evaluate how well the generated image preserved the exact product:
- silhouette preservation
- proportions
- construction
- materials
- colors
- distinguishing features

Score each dimension from 0-100.
overallScore should reflect holistic product fidelity (not scene quality).

Return JSON:
{
  "overallScore": number,
  "silhouetteScore": number,
  "materialScore": number,
  "colorScore": number,
  "featureScore": number,
  "issues": ["short issue descriptions"]
}

issues should list concrete drifts such as "metal finish slightly brighter" or "cord thickness reduced".
Ignore background, lighting, and scene differences unless they change product appearance.${preserveContext}`,
            },
            {
              type: "image_url",
              image_url: { url: sourceDataUrl },
            },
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
        `Product match scoring failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("GPT Vision returned no product match score.");
  }

  let parsed: VisionMatchPayload;
  try {
    parsed = parseVisionPayload(content);
  } catch {
    throw new Error("GPT Vision returned invalid product match JSON.");
  }

  return buildVisionScore(parsed);
}
