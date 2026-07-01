import { finalizeProductImages } from "@/lib/productImageAssets";
import { ensureError } from "@/lib/ensureError";
import type { ProductImage } from "@/lib/productMemory";
import {
  createFallbackProductGroup,
  type ProductGroup,
  type ProductGroupDetectionResult,
  type ProductDetectionStatus,
} from "@/lib/productGroups";
import type { ProductDetectionMode } from "@/lib/campaignGeneration";
import { analyzeProductImagesWithVision } from "@/lib/productVisionAnalysis";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import {
  buildGeminiVisionGenerateContentUrl,
  resolveGeminiKey,
  resolveOpenAiKey,
} from "@/lib/visionProviderUtils";

const MAX_GROUP_IMAGES = 20;

const GROUPING_SYSTEM_PROMPT =
  "You group product photos and return strict JSON only. Each image belongs to exactly one product group.";

function buildGroupingUserPrompt(imageCount: number): string {
  return `These ${imageCount} images may show:
- one product from multiple angles
- OR multiple different products

Return JSON:
{
  "groups": [
    { "label": "short product name", "imageIndexes": [0, 1] }
  ]
}

Use 0-based indexes. If unsure, put all images in one group.`;
}

type GroupingPayload = {
  groups?: Array<{
    label?: unknown;
    imageIndexes?: unknown;
    image_indexes?: unknown;
  }>;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

type GeminiVisionResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
};

type ResolvedProductImage = { image: ProductImage; dataUrl: string };

type ProductGroupDraft = { label: string; images: ProductImage[] };

type GroupingDraft = {
  grouped: Array<{ label: string; images: ProductImage[] }>;
  detectionStatus: ProductDetectionStatus;
  detectionMessage?: string;
};

function normalizeLabel(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function stripJsonFence(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

function parseImageIndexes(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is number =>
      typeof entry === "number" && Number.isInteger(entry) && entry >= 0,
  );
}

function parseGroupingPayload(content: string): GroupingPayload {
  const jsonText = stripJsonFence(content);
  const parsed = JSON.parse(jsonText) as GroupingPayload;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid product grouping JSON.");
  }
  return parsed;
}

async function resolveImageDataUrls(
  images: ProductImage[],
): Promise<Array<{ image: ProductImage; dataUrl: string }>> {
  const { resolveProductImageDataUrl } = await import(
    "@/lib/productReferenceImages"
  );
  const resolved: Array<{ image: ProductImage; dataUrl: string }> = [];

  for (const image of images.slice(0, MAX_GROUP_IMAGES)) {
    const dataUrl = await resolveProductImageDataUrl(image);
    if (dataUrl) resolved.push({ image, dataUrl });
  }

  console.log("[product-detection] detector start", {
    requestedImages: images.length,
    resolvedImages: resolved.length,
    unresolvedIds: images
      .slice(0, MAX_GROUP_IMAGES)
      .filter(
        (image) => !resolved.some((entry) => entry.image.id === image.id),
      )
      .map((image) => image.id),
  });

  return resolved;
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

function buildGroupsFromContent(
  content: string,
  resolved: ResolvedProductImage[],
  sourceImages: ProductImage[],
): ProductGroupDraft[] {
  let parsed: GroupingPayload;
  try {
    parsed = parseGroupingPayload(content);
  } catch (error) {
    console.log("[product-detection] error", {
      stage: "json-parse",
      message: ensureError(error).message,
      content,
    });
    throw new Error("Vision returned invalid product grouping JSON.");
  }

  const groups = parsed.groups ?? [];
  console.log("[product-detection] parsed groups", groups);

  if (!Array.isArray(groups) || groups.length === 0) {
    const message = "Vision returned no product groups.";
    console.log("[product-detection] error", { stage: "empty-groups", message });
    throw new Error(message);
  }

  const assigned = new Set<number>();
  const result: ProductGroupDraft[] = [];

  groups.forEach((group, groupIndex) => {
    const indexes = parseImageIndexes(
      group.imageIndexes ?? group.image_indexes,
    ).filter((value) => value < resolved.length && !assigned.has(value));

    if (indexes.length === 0) return;

    indexes.forEach((index) => assigned.add(index));
    result.push({
      label: normalizeLabel(group.label, `Product ${groupIndex + 1}`),
      images: finalizeProductImages(
        indexes.map((index) => resolved[index]!.image),
      ),
    });
  });

  const unassigned = resolved
    .map((entry, index) => ({ entry, index }))
    .filter(({ index }) => !assigned.has(index));

  if (unassigned.length > 0) {
    result.push({
      label: "Additional product",
      images: finalizeProductImages(unassigned.map(({ entry }) => entry.image)),
    });
  }

  if (result.length === 0) {
    const message = "Vision returned no assignable product groups.";
    console.log("[product-detection] error", {
      stage: "no-assignable-groups",
      message,
    });
    throw new Error(message);
  }

  console.log("[groups]", {
    uploadedImages: sourceImages.length,
    groups: result.length,
    names: result.map((group) => group.label),
  });

  return result;
}

async function detectGroupsWithOpenAi(
  resolved: ResolvedProductImage[],
  sourceImages: ProductImage[],
  apiKey: string,
): Promise<ProductGroupDraft[]> {
  const imageParts = resolved.map(({ dataUrl }) => ({
    type: "image_url" as const,
    image_url: { url: dataUrl },
  }));

  console.log("[product-detection] openai request", {
    model: PRODUCT_VISION_MODEL,
    imageCount: resolved.length,
  });

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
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
            content: GROUPING_SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: buildGroupingUserPrompt(resolved.length),
              },
              ...imageParts,
            ],
          },
        ],
      }),
    });
  } catch (error) {
    throw error;
  }

  const payload = (await response.json()) as OpenAiVisionResponse;

  console.log("[product-detection] raw response", {
    provider: "openai",
    ok: response.ok,
    status: response.status,
    content: payload.choices?.[0]?.message?.content ?? null,
    apiError: payload.error?.message ?? null,
  });

  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Product grouping failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Vision returned no grouping result.");
  }

  return buildGroupsFromContent(content, resolved, sourceImages);
}

async function detectGroupsWithGemini(
  resolved: ResolvedProductImage[],
  sourceImages: ProductImage[],
  apiKey: string,
): Promise<ProductGroupDraft[]> {
  const prompt = `${GROUPING_SYSTEM_PROMPT}\n\n${buildGroupingUserPrompt(resolved.length)}`;

  console.log("[gemini] request", {
    feature: "product-grouping",
    imageCount: resolved.length,
  });

  const response = await fetch(buildGeminiVisionGenerateContentUrl(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              ...resolved.map(({ dataUrl }) =>
                dataUrlToGeminiInlinePart(dataUrl),
              ),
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

  const payload = (await response.json()) as GeminiVisionResponse;

  console.log("[gemini] response", {
    feature: "product-grouping",
    ok: response.ok,
    status: response.status,
    content: payload.candidates?.[0]?.content?.parts?.[0]?.text ?? null,
    apiError: payload.error?.message ?? null,
  });

  console.log("[product-detection] raw response", {
    provider: "gemini",
    ok: response.ok,
    status: response.status,
    content: payload.candidates?.[0]?.content?.parts?.[0]?.text ?? null,
    apiError: payload.error?.message ?? null,
  });

  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Gemini product grouping failed (${response.status}).`,
    );
  }

  const content = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!content) {
    throw new Error("Gemini vision returned no grouping result.");
  }

  return buildGroupsFromContent(content, resolved, sourceImages);
}

async function tryOpenAiThenGemini<T>(input: {
  openAiKey?: string | null;
  geminiKey?: string | null;
  runOpenAi: (apiKey: string) => Promise<T>;
  runGemini: (apiKey: string) => Promise<T>;
}): Promise<{ result: T | null; provider: "openai" | "gemini" | null; error?: Error }> {
  const openAiKey = input.openAiKey?.trim();
  const geminiKey = input.geminiKey?.trim();

  if (openAiKey) {
    try {
      console.log("[product-detection] openai start");
      const result = await input.runOpenAi(openAiKey);
      console.log("[product-detection] provider success", { provider: "openai" });
      return { result, provider: "openai" };
    } catch (error) {
      const err = ensureError(error);
      console.log("[product-detection] openai failed", err.message);

      if (geminiKey) {
        try {
          console.log("[product-detection] gemini start");
          const result = await input.runGemini(geminiKey);
          console.log("[product-detection] provider success", {
            provider: "gemini",
          });
          return { result, provider: "gemini" };
        } catch (geminiError) {
          const geminiErr = ensureError(geminiError);
          console.log("[product-detection] gemini failed", geminiErr.message);
          return { result: null, provider: null, error: geminiErr };
        }
      }

      return { result: null, provider: null, error: err };
    }
  }

  if (geminiKey) {
    try {
      console.log("[product-detection] gemini start");
      const result = await input.runGemini(geminiKey);
      console.log("[product-detection] provider success", { provider: "gemini" });
      return { result, provider: "gemini" };
    } catch (error) {
      const err = ensureError(error);
      console.log("[product-detection] gemini failed", err.message);
      return { result: null, provider: null, error: err };
    }
  }

  return {
    result: null,
    provider: null,
    error: new Error("No vision provider API key is configured."),
  };
}

async function detectGroupsWithProviderFallback(
  images: ProductImage[],
  openAiKey?: string | null,
  geminiKey?: string | null,
): Promise<ProductGroupDraft[]> {
  const resolved = await resolveImageDataUrls(images);
  if (resolved.length === 0) {
    throw new Error("No readable product images for grouping.");
  }

  const attempt = await tryOpenAiThenGemini({
    openAiKey,
    geminiKey,
    runOpenAi: (apiKey) => detectGroupsWithOpenAi(resolved, images, apiKey),
    runGemini: (apiKey) => detectGroupsWithGemini(resolved, images, apiKey),
  });

  if (attempt.result) {
    return attempt.result;
  }

  throw attempt.error ?? new Error("Product grouping failed.");
}

export async function analyzeProductGroups(input: {
  images: ProductImage[];
  apiKey?: string;
  geminiApiKey?: string;
  productUrl?: string;
  productDetection?: ProductDetectionMode;
}): Promise<ProductGroupDetectionResult> {
  const images = finalizeProductImages(input.images.slice(0, MAX_GROUP_IMAGES));
  const productDetection = input.productDetection ?? "automatic";
  const openAiKey = resolveOpenAiKey(input.apiKey);
  const geminiKey = resolveGeminiKey(input.geminiApiKey);
  const hasVisionKey = Boolean(openAiKey || geminiKey);
  const hasOpenAiKey = Boolean(openAiKey);

  if (images.length === 0) {
    return {
      groups: [],
      campaignType: "product-campaign",
      detectionStatus: "success",
    };
  }

  let draft: GroupingDraft;

  if (productDetection === "one-product") {
    draft = {
      grouped: [{ label: "Product 1", images }],
      detectionStatus: "one-product-mode",
    };
  } else if (!hasVisionKey) {
    draft = {
      grouped: [],
      detectionStatus: "failed",
      detectionMessage:
        "An OpenAI or Gemini API key is required for automatic product detection.",
    };
    console.log("[product-detection] error", {
      stage: "no-api-key",
      message: draft.detectionMessage,
    });
  } else {
    try {
      const grouped = await detectGroupsWithProviderFallback(
        images,
        openAiKey,
        geminiKey,
      );
      draft = {
        grouped,
        detectionStatus: "success",
      };
      if (
        productDetection === "multiple-products" &&
        grouped.length === 1 &&
        images.length >= 2
      ) {
        console.log(
          "[groups] multiple-products mode requested but vision returned one group",
        );
      }
    } catch (error) {
      const message = ensureError(error).message;
      console.log("[import] AI analysis failed", message);
      draft = {
        grouped: [],
        detectionStatus: "failed",
        detectionMessage: message,
      };
    }
  }

  if (productDetection === "one-product") {
    draft.grouped = [
      {
        label: draft.grouped[0]?.label ?? "Product 1",
        images,
      },
    ];
  }

  const groups: ProductGroup[] = [];

  for (const [index, group] of draft.grouped.entries()) {
    const fallback = createFallbackProductGroup(group.images, group.label);
    try {
      if (hasOpenAiKey) {
        const analysis = await analyzeProductImagesWithVision(
          openAiKey!,
          group.images,
          input.productUrl?.trim() || "uploaded-products",
        );
        groups.push({
          id: `group-${Date.now()}-${index}`,
          label: analysis.suggestedName.trim() || group.label,
          images: group.images,
          productVisualDna: analysis.productVisualDna,
          productMemory: analysis.productMemory,
          confidence: analysis.confidenceScore,
        });
      } else {
        groups.push({
          ...fallback,
          id: `group-${Date.now()}-${index}`,
          label: group.label,
        });
      }
    } catch (analysisError) {
      console.error("[product-groups] per-group analysis failed", analysisError);
      groups.push({
        ...fallback,
        id: `group-${Date.now()}-${index}`,
        label: group.label,
      });
    }
  }

  const campaignType =
    groups.length >= 2 ? "collection-campaign" : "product-campaign";

  console.log("[campaign]", {
    groups: groups.length,
    campaignType,
    productDetection,
    detectionStatus: draft.detectionStatus,
  });

  return {
    groups,
    campaignType,
    detectionStatus: draft.detectionStatus,
    detectionMessage: draft.detectionMessage,
  };
}
