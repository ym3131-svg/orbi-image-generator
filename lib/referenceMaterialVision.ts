import type { VisualDnaStyle } from "@/lib/visualDna";
import { EMPTY_VISUAL_DNA_STYLE } from "@/lib/visualDna";
import type { MaterialCategory } from "@/lib/materialLighting";
import { MATERIAL_CATEGORIES } from "@/lib/materialLighting";
import {
  normalizeMaterialLightingRule,
  normalizeReferenceMaterialProfile,
  type MaterialLightingRule,
  type ReferenceMaterialProfile,
} from "@/lib/referenceMaterialProfile";
import {
  normalizePhotographyProfile,
  type PhotographyProfile,
} from "@/lib/photographyProfile";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import { MAX_REFERENCE_VISION_IMAGES } from "@/lib/referenceImageRanking";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { resolveCreativeReferenceDataUrls } from "@/lib/creativeReferenceImages";
import { buildGeminiVisionGenerateContentUrl } from "@/lib/visionProviderUtils";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type VisionStylePayload = Partial<VisualDnaStyle>;
type VisionMaterialRulePayload = Partial<MaterialLightingRule>;
type VisionProfilePayload = {
  objectTypes?: string[] | string;
  detectedMaterials?: string[];
  materialLightingRules?: Partial<
    Record<MaterialCategory, VisionMaterialRulePayload>
  >;
  confidence?: number;
};

type VisionPhotographyProfilePayload = {
  objectTypes?: string[] | string;
  photographyTechniques?: string[] | string;
  compositionStyle?: string;
  cameraDistance?: string;
  focalLengthStyle?: string;
  depthOfFieldStyle?: string;
  shadowStyle?: string;
};

type VisionAnalysisPayload = {
  style?: VisionStylePayload;
  referenceMaterialProfile?: VisionProfilePayload;
  photographyProfile?: VisionPhotographyProfilePayload;
};

export type ReferenceMaterialVisionResult = {
  style: VisualDnaStyle;
  referenceMaterialProfile: ReferenceMaterialProfile;
  photographyProfile: PhotographyProfile;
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

type GeminiVisionResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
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
          "Mozilla/5.0 (compatible; ORBIReferenceVision/1.0; +https://orbi.local)",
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

function parseVisionPayload(content: string): VisionAnalysisPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as VisionAnalysisPayload;
}

function normalizeStyle(payload: VisionStylePayload | undefined): VisualDnaStyle {
  if (!payload) return { ...EMPTY_VISUAL_DNA_STYLE };

  return {
    lightingStyle:
      typeof payload.lightingStyle === "string" ? payload.lightingStyle : "",
    compositionStyle:
      typeof payload.compositionStyle === "string"
        ? payload.compositionStyle
        : "",
    backgroundStyle:
      typeof payload.backgroundStyle === "string"
        ? payload.backgroundStyle
        : "",
    colorTreatment:
      typeof payload.colorTreatment === "string"
        ? payload.colorTreatment
        : "",
    materialTreatment:
      typeof payload.materialTreatment === "string"
        ? payload.materialTreatment
        : "",
    mood: typeof payload.mood === "string" ? payload.mood : "",
  };
}

function normalizeObjectTypes(value: unknown): string[] {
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

function normalizeDetectedMaterials(value: unknown): MaterialCategory[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(
      (item): item is MaterialCategory =>
        typeof item === "string" &&
        MATERIAL_CATEGORIES.includes(item as MaterialCategory),
    )
    .filter((item, index, array) => array.indexOf(item) === index);
}

function normalizeProfilePayload(
  payload: VisionProfilePayload | undefined,
  analyzedAt: number,
): ReferenceMaterialProfile {
  if (!payload) {
    return normalizeReferenceMaterialProfile({
      analyzedAt,
    });
  }

  const materialLightingRules: Partial<
    Record<MaterialCategory, MaterialLightingRule>
  > = {};

  if (
    payload.materialLightingRules &&
    typeof payload.materialLightingRules === "object"
  ) {
    for (const category of MATERIAL_CATEGORIES) {
      const rule = payload.materialLightingRules[category];
      if (rule) {
        materialLightingRules[category] = normalizeMaterialLightingRule(rule);
      }
    }
  }

  return normalizeReferenceMaterialProfile({
    detectedMaterials: normalizeDetectedMaterials(payload.detectedMaterials),
    objectTypes: normalizeObjectTypes(payload.objectTypes),
    materialLightingRules,
    confidence: payload.confidence,
    analyzedAt,
  });
}

function normalizePhotographyProfilePayload(
  payload: VisionPhotographyProfilePayload | undefined,
  analyzedAt: number,
): PhotographyProfile {
  if (!payload) {
    return normalizePhotographyProfile({ analyzedAt });
  }

  return normalizePhotographyProfile({
    objectTypes: normalizeObjectTypes(payload.objectTypes),
    photographyTechniques: normalizeObjectTypes(payload.photographyTechniques),
    compositionStyle: payload.compositionStyle,
    cameraDistance: payload.cameraDistance,
    focalLengthStyle: payload.focalLengthStyle,
    depthOfFieldStyle: payload.depthOfFieldStyle,
    shadowStyle: payload.shadowStyle,
    analyzedAt,
  });
}

function buildVisionPrompt(websiteUrl: string, brandName: string): string {
  const materialList = MATERIAL_CATEGORIES.join(", ");

  return `Analyze these reference images from ${brandName}'s website (${websiteUrl}).

Study how this brand photographs products and objects — both WHAT materials appear and HOW those objects are photographed. Return strict JSON with three top-level keys: "style", "referenceMaterialProfile", and "photographyProfile".

For "style", extract the brand's overall visual DNA (aesthetic mood and art direction):
- lightingStyle
- compositionStyle
- backgroundStyle
- colorTreatment
- materialTreatment
- mood

For "referenceMaterialProfile", analyze visible materials and how they are lit:
- objectTypes: array of visible object categories (e.g. watches, jewelry, vases, candles, apparel)
- detectedMaterials: array using only these values: ${materialList}
- materialLightingRules: object keyed by material category. For each detected material include:
  - lightingStyle: how this brand lights that material (e.g. ceramic: soft wrap lighting, textile: grazing light)
  - shadowTreatment: how shadows are handled for that material
  - reflectionBehavior: how reflections/specular response appear (e.g. watch: controlled reflections)
  - surfaceTextureCues: how surface texture and finish are rendered
- confidence: 0-100 score for material analysis confidence

For "photographyProfile", analyze HOW objects are photographed across the brand imagery:
- objectTypes: array of object categories this profile describes (e.g. watch, jewelry, ceramic vessel, textile accessory)
- photographyTechniques: array of specific techniques observed (e.g. macro detail, edge highlights, shallow depth of field, controlled reflections, soft wrap lighting, grazing light)
- compositionStyle: how subjects are framed and arranged
- cameraDistance: typical shooting distance (e.g. macro close-up, medium product distance, full object in frame)
- focalLengthStyle: lens character (e.g. macro lens compression, standard product lens, wide environmental)
- depthOfFieldStyle: depth of field behavior (e.g. shallow depth of field with soft background, deep focus across object)
- shadowStyle: overall shadow treatment in object photography

Use these object-type examples as guidance when relevant:
- Watch: macro detail, controlled reflections
- Jewelry: edge highlights, shallow depth of field
- Ceramic: soft wrap lighting
- Textile: grazing light

Focus on observable photography behavior in the reference images, not generic marketing language.`;
}

async function loadReferenceVisionImageDataUrls(
  imageUrls: string[],
  referenceImages?: CreativeReferenceImage[],
): Promise<string[]> {
  if (referenceImages?.length) {
    const fromLocal = await resolveCreativeReferenceDataUrls(
      referenceImages.slice(0, MAX_REFERENCE_VISION_IMAGES),
    );
    console.log("[brand-dna] image load", {
      source: "localPath",
      requested: referenceImages.length,
      loaded: fromLocal.length,
      paths: referenceImages
        .slice(0, MAX_REFERENCE_VISION_IMAGES)
        .map((image) => image.localPath ?? image.url),
    });
    return fromLocal;
  }

  const selectedUrls = imageUrls.slice(0, MAX_REFERENCE_VISION_IMAGES);
  const dataUrls: string[] = [];

  for (const url of selectedUrls) {
    const dataUrl = await fetchRemoteImageAsDataUrl(url);
    if (dataUrl) dataUrls.push(dataUrl);
  }

  console.log("[brand-dna] image load", {
    source: "remoteUrl",
    requested: selectedUrls.length,
    loaded: dataUrls.length,
  });

  return dataUrls;
}

function buildReferenceVisionResult(
  parsed: VisionAnalysisPayload,
): ReferenceMaterialVisionResult {
  const analyzedAt = Date.now();
  const referenceMaterialProfile = normalizeProfilePayload(
    parsed.referenceMaterialProfile,
    analyzedAt,
  );
  const photographyProfile = normalizePhotographyProfilePayload(
    parsed.photographyProfile,
    analyzedAt,
  );
  const style = normalizeStyle(parsed.style);

  const confidenceScore = Math.max(
    referenceMaterialProfile.confidence,
    typeof parsed.referenceMaterialProfile?.confidence === "number"
      ? Math.round(parsed.referenceMaterialProfile.confidence)
      : 0,
  );

  return {
    style,
    referenceMaterialProfile: {
      ...referenceMaterialProfile,
      confidence: confidenceScore,
      analyzedAt,
    },
    photographyProfile,
    confidenceScore,
  };
}

function dataUrlToGeminiInlinePart(dataUrl: string): {
  inline_data: { mime_type: string; data: string };
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  return {
    inline_data: {
      mime_type: match?.[1] ?? "image/jpeg",
      data: match?.[2] ?? "",
    },
  };
}

export async function analyzeReferenceImagesWithGeminiVision(
  apiKey: string,
  imageUrls: string[],
  websiteUrl: string,
  brandName: string,
  referenceImages?: CreativeReferenceImage[],
): Promise<ReferenceMaterialVisionResult> {
  const dataUrls = await loadReferenceVisionImageDataUrls(
    imageUrls,
    referenceImages,
  );

  if (dataUrls.length === 0) {
    throw new Error(
      "Could not load any reference website images for visual analysis.",
    );
  }

  const prompt = buildVisionPrompt(websiteUrl, brandName);

  console.log("[gemini] request", {
    feature: "brand-dna",
    imageCount: dataUrls.length,
    websiteUrl,
    brandName,
  });

  const response = await fetch(buildGeminiVisionGenerateContentUrl(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              ...dataUrls.map((dataUrl) => dataUrlToGeminiInlinePart(dataUrl)),
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    },
  );

  const data = (await response.json()) as GeminiVisionResponse;

  console.log("[gemini] response", {
    feature: "brand-dna",
    ok: response.ok,
    status: response.status,
    content: data.candidates?.[0]?.content?.parts?.[0]?.text ?? null,
    apiError: data.error?.message ?? null,
  });

  if (!response.ok) {
    const message =
      data.error?.message ??
      `Gemini vision request failed (${response.status}).`;
    console.log("[brand-dna] gemini failed", message);
    throw new Error(message);
  }

  const content = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!content) {
    throw new Error("Gemini vision returned an empty analysis.");
  }

  return buildReferenceVisionResult(parseVisionPayload(content));
}

export async function analyzeReferenceImagesWithVision(
  apiKey: string,
  imageUrls: string[],
  websiteUrl: string,
  brandName: string,
  referenceImages?: CreativeReferenceImage[],
): Promise<ReferenceMaterialVisionResult> {
  const dataUrls = await loadReferenceVisionImageDataUrls(
    imageUrls,
    referenceImages,
  );
  const imageParts: Array<{ type: "image_url"; image_url: { url: string } }> =
    dataUrls.map((dataUrl) => ({
      type: "image_url" as const,
      image_url: { url: dataUrl },
    }));

  if (imageParts.length === 0) {
    throw new Error(
      "Could not load any reference website images for visual analysis.",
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
            "You analyze brand reference photography and return strict JSON only. Describe how objects are photographed and how materials are lit, not generic art direction.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: buildVisionPrompt(websiteUrl, brandName),
            },
            ...imageParts,
          ],
        },
      ],
      temperature: 0.2,
    }),
  });

  const data = (await response.json()) as OpenAiVisionResponse;
  if (!response.ok) {
    const message =
      data.error?.message ??
      `OpenAI vision request failed (${response.status}).`;
    console.log("[brand-dna] openai failed", message);
    throw new Error(message);
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI vision returned an empty analysis.");
  }

  const parsed = parseVisionPayload(content);
  return buildReferenceVisionResult(parsed);
}
