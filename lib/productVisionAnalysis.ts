import type { ProductImage } from "@/lib/productMemory";
import { buildPreserveFeatures } from "@/lib/productMemory";
import type { ProductMemory } from "@/lib/productMemory";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  normalizeProductSurfaceDna,
  type ProductSurfaceDna,
} from "@/lib/productSurfaceDna";
import { readLocalImageAsDataUrl } from "@/lib/productImageStorage";

import { getSourceOfTruthImages } from "@/lib/productImageAssets";

const MAX_VISION_IMAGES = 4;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type VisionAnalysisPayload = {
  category?: unknown;
  silhouette?: unknown;
  proportions?: unknown;
  construction?: unknown;
  materials?: unknown;
  finishes?: unknown;
  colors?: unknown;
  distinguishingFeatures?: unknown;
  preserveFeatures?: unknown;
  suggestedName?: unknown;
  productDescription?: unknown;
  visualDetails?: unknown;
  themes?: unknown;
  avoidKeywords?: unknown;
  confidenceScore?: unknown;
  surfaceDna?: unknown;
};

export type ProductVisionAnalysisResult = {
  productVisualDna: ProductVisualDna;
  productSurfaceDna: ProductSurfaceDna;
  productMemory: ProductMemory;
  suggestedName: string;
  productDescription: string;
  materials: string;
  visualDetails: string;
  themes: string;
  avoidKeywords: string;
  confidenceScore: number;
};

type OpenAiVisionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: { message?: string };
};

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
          "Mozilla/5.0 (compatible; ORBIProductMemory/1.0; +https://orbi.local)",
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

async function imageToDataUrl(image: ProductImage): Promise<string | null> {
  if (image.localPath) {
    const local = await readLocalImageAsDataUrl(image.localPath);
    if (local) return local;
  }
  return fetchRemoteImageAsDataUrl(image.url);
}

function parseVisionPayload(content: string): VisionAnalysisPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as VisionAnalysisPayload;
}

function normalizeText(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value
      .map((v) => String(v).trim())
      .filter(Boolean)
      .join(", ");
  }

  if (value !== null && typeof value === "object") {
    return Object.values(value as Record<string, unknown>)
      .map((v) => normalizeText(v))
      .filter(Boolean)
      .join(", ");
  }

  return "";
}

function describeFieldType(value: unknown): string {
  if (Array.isArray(value)) {
    return `array[${value.length}]`;
  }

  if (value !== null && typeof value === "object") {
    return "object";
  }

  return typeof value;
}

function normalizePreserveFeatures(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/[,;\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function buildVisualDetails(payload: VisionAnalysisPayload): string {
  const direct = normalizeText(payload.visualDetails);
  if (direct) return direct;

  return [
    payload.silhouette,
    payload.proportions,
    payload.distinguishingFeatures,
  ]
    .map((value) => normalizeText(value))
    .filter(Boolean)
    .join(", ");
}

export async function analyzeProductImagesWithVision(
  apiKey: string,
  productImages: ProductImage[],
  productUrl: string,
): Promise<ProductVisionAnalysisResult> {
  const selectedImages = getSourceOfTruthImages(productImages).slice(
    0,
    MAX_VISION_IMAGES,
  );
  const imageParts: Array<{ type: "image_url"; image_url: { url: string } }> =
    [];

  for (const image of selectedImages) {
    const dataUrl = await imageToDataUrl(image);
    if (dataUrl) {
      imageParts.push({
        type: "image_url",
        image_url: { url: dataUrl },
      });
    }
  }

  if (imageParts.length === 0) {
    throw new Error(
      "Could not load any product images for visual analysis.",
    );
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
            "You analyze product images and return strict JSON only. Analyze only the physical product. Product appearance is the source of truth.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze only the physical product in these images from ${productUrl}.

Ignore:
- hands
- backgrounds
- props
- shadows
- environments

Determine:
- category
- silhouette
- construction
- proportions
- materials
- finishes
- colors
- distinguishingFeatures
- preserveFeatures (array of exact visual traits that must never change)
- suggestedName
- productDescription (visible appearance only)
- themes
- avoidKeywords
- confidenceScore (0-100)
- surfaceDna: {
    "metalType": "silver | gold | none | mixed | etc.",
    "glossLevel": "matte | satin | glossy | mirror | etc.",
    "translucency": "opaque | translucent | transparent | etc.",
    "pearlLuster": "none | soft | strong | iridescent | etc.",
    "gemstoneSpecularity": "none | moderate | high | etc.",
    "reflectiveMaterial": "silver | gold | polished stone | pearl | glass | matte material | etc."
  }

Return JSON only. The generated image must depict THIS exact product photographed differently — not a new product inspired by it.`,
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
        `Product visual analysis failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("GPT Vision returned no product analysis.");
  }

  let parsed: VisionAnalysisPayload;
  try {
    parsed = parseVisionPayload(content);
  } catch {
    throw new Error("GPT Vision returned invalid product analysis JSON.");
  }

  console.log("[vision] raw GPT response", parsed);
  console.log("[vision] field types", {
    themes: describeFieldType(parsed.themes),
    materials: describeFieldType(parsed.materials),
    visualDetails: describeFieldType(parsed.visualDetails),
    visualDetailsComponents: {
      silhouette: describeFieldType(parsed.silhouette),
      proportions: describeFieldType(parsed.proportions),
      distinguishingFeatures: describeFieldType(
        parsed.distinguishingFeatures,
      ),
    },
    avoidKeywords: describeFieldType(parsed.avoidKeywords),
  });

  const analyzedAt = Date.now();
  const sourceImageUrls = selectedImages.map((image) => image.url);
  const productSurfaceDna = normalizeProductSurfaceDna(parsed.surfaceDna);
  const productVisualDna: ProductVisualDna = {
    category: normalizeText(parsed.category),
    silhouette: normalizeText(parsed.silhouette),
    proportions: normalizeText(parsed.proportions),
    construction: normalizeText(parsed.construction),
    materials: normalizeText(parsed.materials),
    finishes: normalizeText(parsed.finishes),
    colors: normalizeText(parsed.colors),
    distinguishingFeatures: normalizeText(parsed.distinguishingFeatures),
    surfaceDna: productSurfaceDna,
    sourceImageUrls,
    analyzedAt,
  };

  const confidenceScore =
    typeof parsed.confidenceScore === "number"
      ? Math.max(0, Math.min(100, Math.round(parsed.confidenceScore)))
      : 82;

  const preserveFeatures =
    normalizePreserveFeatures(parsed.preserveFeatures).length > 0
      ? normalizePreserveFeatures(parsed.preserveFeatures)
      : buildPreserveFeatures(productVisualDna);

  const productMemory: ProductMemory = {
    confidence: confidenceScore,
    preserveFeatures,
    analyzedAt,
  };

  return {
    productVisualDna,
    productSurfaceDna,
    productMemory,
    suggestedName: normalizeText(parsed.suggestedName),
    productDescription: normalizeText(parsed.productDescription),
    materials:
      normalizeText(parsed.materials) || productVisualDna.materials,
    visualDetails: buildVisualDetails(parsed),
    themes: normalizeText(parsed.themes),
    avoidKeywords: normalizeText(parsed.avoidKeywords),
    confidenceScore,
  };
}
