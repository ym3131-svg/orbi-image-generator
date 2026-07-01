import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import { resolveCreativeReferenceDataUrls } from "@/lib/creativeReferenceImages";
import {
  normalizeReferenceProductOccupancy,
  type ReferenceDna,
} from "@/lib/referenceDna";
import { normalizeReferenceLightingDna } from "@/lib/referenceLightingDna";
import { normalizeReferenceReflectionDna } from "@/lib/referenceReflectionDna";
import { normalizeReferenceCameraDna } from "@/lib/referenceCameraDna";
import { normalizeReferenceColorDna } from "@/lib/referenceColorDna";
import {
  ensureVariationColorPalettes,
  normalizeVariationColorPalettes,
} from "@/lib/variationColorPalette";
import { PRODUCT_VISION_MODEL } from "@/lib/productVisualDna";
import { buildGeminiVisionGenerateContentUrl } from "@/lib/visionProviderUtils";

const MAX_REFERENCE_DNA_IMAGES = 8;

type ReferenceDnaPayload = {
  composition?: unknown;
  cameraDistance?: unknown;
  productScale?: unknown;
  referenceProductOccupancy?: unknown;
  lighting?: unknown;
  environment?: unknown;
  styling?: unknown;
  colorPalette?: unknown;
  depthOfField?: unknown;
  propUsage?: unknown;
  lightingDna?: unknown;
  reflectionDna?: unknown;
  cameraDna?: unknown;
  colorDna?: unknown;
  variationColorPalettes?: unknown;
  confidence?: unknown;
};

type OpenAiVisionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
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

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseReferenceDnaPayload(content: string): ReferenceDnaPayload {
  const trimmed = content.trim();
  const jsonText = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : trimmed;

  return JSON.parse(jsonText) as ReferenceDnaPayload;
}

function buildReferenceDnaPrompt(imageCount: number): string {
  return `Analyze these ${imageCount} creative reference photograph(s).

These images define HOW to photograph a product — not WHAT the product is.
Extract the photographic language only.

Return strict JSON:
{
  "composition": "framing, placement, negative space, crop, subject position",
  "cameraDistance": "macro close-up | medium product distance | wide environmental, etc.",
  "productScale": "how large the hero product appears relative to the frame",
  "referenceProductOccupancy": 15,
  "lighting": "direction, quality, contrast, shadow behavior",
  "environment": "surface, backdrop, set, location",
  "styling": "editorial styling, art direction, luxury cues",
  "colorPalette": "dominant colors and grading",
  "depthOfField": "shallow | deep, background blur behavior",
  "propUsage": "supporting props and their role",
  "lightingDna": {
    "lightDirection": "upper left | right | top | front | back | overhead | side | rim | etc.",
    "lightSoftness": "soft | hard | diffused | specular | etc.",
    "colorTemperature": "warm | cool | neutral | daylight | tungsten | etc.",
    "shadowStrength": "soft | deep | minimal | harsh | etc.",
    "contrast": "high | low | medium | etc.",
    "exposure": "bright | dark | balanced | high-key | low-key | etc.",
    "reflectionStyle": "specular | matte | mirror-like | neutral | controlled | etc.",
    "depthOfField": "shallow | deep | moderate | etc.",
    "highlightIntensity": "subtle | moderate | strong | specular | etc."
  },
  "reflectionDna": {
    "reflectionIntensity": "low | medium | high | subtle | strong | etc.",
    "reflectionSoftness": "soft | hard | diffused | crisp | etc.",
    "environmentalColor": "warm | cool | neutral | brown | green | etc.",
    "highlightShape": "controlled | broad | pinpoint | soft | etc.",
    "metalContrast": "low | medium | high | etc.",
    "surfaceGloss": "matte | satin | glossy | mirror | etc.",
    "ambientBounce": "warm | cool | brown | minimal | strong | etc.",
    "specularStrength": "low | medium | high | controlled | etc."
  },
  "cameraDna": {
    "cameraDistance": "macro | close-up | medium | wide | etc.",
    "lensType": "macro lens | telephoto | standard | wide angle | etc.",
    "focalLengthStyle": "compressed | natural | wide | telephoto | etc.",
    "cropStyle": "tight crop | negative space | centered editorial | off-center editorial | etc.",
    "angle": "top-down | eye-level | low angle | 45-degree angle | etc.",
    "perspective": "flat | shallow depth | dramatic | natural | etc.",
    "productScale": "small in frame | medium in frame | dominant in frame | etc.",
    "focusDepth": "shallow | deep | moderate | etc.",
    "framingStyle": "minimal | editorial | environmental | detail | etc."
  },
  "colorDna": {
    "dominantColors": "warm beige, cream, sand",
    "secondaryColors": "taupe, soft brown, olive undertones",
    "temperature": "warm | cool | neutral",
    "saturation": "low | medium | high",
    "materialPalette": "linen, stone, wood, ceramic",
    "moodLabel": "Warm beige luxury"
  },
  "variationColorPalettes": [
    {
      "label": "Warm beige",
      "description": "soft warm beige surfaces with cream highlights",
      "materials": "linen, plaster, travertine",
      "isReferenceMatch": true
    },
    {
      "label": "Olive stone",
      "description": "muted olive-gray stone with warm shadow tones",
      "materials": "soapstone, linen, aged wood",
      "isReferenceMatch": false
    }
  ],
  "confidence": 85
}

referenceProductOccupancy must be an integer 1-95 estimating what percentage of the total image area the primary product occupies.
Be precise — editorial jewelry campaigns often place the product at 10-25% of the frame, not centered catalog shots at 70%+.

For lightingDna, extract the physical lighting setup visible in the references — direction, softness, temperature, shadow strength, contrast, exposure, reflection style, depth of field, and highlight intensity. Use concise categorical values (e.g. "Upper left", "Warm", "Soft", "Shallow").

For reflectionDna, extract how reflective surfaces behave in the references — reflection intensity and softness, environmental color pickup, highlight shape, metal contrast, surface gloss, ambient bounce, and specular strength. Examples: Aesop uses soft reflections with warm bounce and low specular; luxury jewelry uses strong highlights with controlled specular and dark reflections.

For cameraDna, extract the camera language — distance, lens type, focal length style, crop, angle, perspective, product scale in frame, focus depth, and framing style. Use concise categorical values (e.g. "Close-up", "Macro lens", "45-degree angle", "Off-center editorial", "Shallow", "Small in frame").

For colorDna, extract environmental color language only — dominant and secondary colors, temperature, saturation, material palette, and a short mood label (e.g. "Warm beige luxury"). Ignore product colors.

For variationColorPalettes, generate 3-5 related environmental palettes within the same color family and mood as the references. The first palette must match the reference (isReferenceMatch: true). Alternate palettes must feel related and editorial — e.g. warm beige may shift to cream, sand, olive stone, warm brown, or charcoal. Never include neon, high saturation, or unrelated families.

Ignore the specific product identity. Describe only scene, camera, lighting, and composition.`;
}

export function normalizeReferenceDnaPayload(
  payload: ReferenceDnaPayload,
  sourceImageCount: number,
  analyzedAt = Date.now(),
): ReferenceDna {
  const colorPalette = readString(payload.colorPalette);
  const colorDna = normalizeReferenceColorDna(payload.colorDna);
  const variationColorPalettes = ensureVariationColorPalettes({
    colorDna,
    fallbackPalette: colorPalette,
    existing: normalizeVariationColorPalettes(payload.variationColorPalettes),
  });

  return {
    composition: readString(payload.composition),
    cameraDistance: readString(payload.cameraDistance),
    productScale: readString(payload.productScale),
    referenceProductOccupancy: normalizeReferenceProductOccupancy(
      payload.referenceProductOccupancy,
    ),
    lighting: readString(payload.lighting),
    environment: readString(payload.environment),
    styling: readString(payload.styling),
    colorPalette,
    depthOfField: readString(payload.depthOfField),
    propUsage: readString(payload.propUsage),
    lightingDna: normalizeReferenceLightingDna(payload.lightingDna),
    reflectionDna: normalizeReferenceReflectionDna(payload.reflectionDna),
    cameraDna: normalizeReferenceCameraDna(payload.cameraDna),
    colorDna,
    variationColorPalettes,
    analyzedAt,
    confidence:
      typeof payload.confidence === "number" && Number.isFinite(payload.confidence)
        ? Math.max(0, Math.min(100, Math.round(payload.confidence)))
        : 0,
    sourceImageCount,
  };
}

export async function analyzeCreativeReferencesWithVision(
  apiKey: string,
  references: CreativeReferenceImage[],
): Promise<ReferenceDna> {
  const dataUrls = (
    await resolveCreativeReferenceDataUrls(
      references.slice(0, MAX_REFERENCE_DNA_IMAGES),
    )
  ).slice(0, MAX_REFERENCE_DNA_IMAGES);

  if (dataUrls.length === 0) {
    throw new Error(
      "Could not load any creative reference images for analysis.",
    );
  }

  const imageParts = dataUrls.map((dataUrl) => ({
    type: "image_url" as const,
    image_url: { url: dataUrl },
  }));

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
            "You analyze creative reference photography and return strict JSON only. Focus on composition, camera, lighting, environment, structured lighting DNA, reflection DNA, camera DNA — never product identity.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: buildReferenceDnaPrompt(dataUrls.length) },
            ...imageParts,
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
        `Reference DNA analysis failed (${response.status}).`,
    );
  }

  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Reference DNA analysis returned no result.");
  }

  const parsed = parseReferenceDnaPayload(content);
  return normalizeReferenceDnaPayload(parsed, dataUrls.length);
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

export async function analyzeCreativeReferencesWithGeminiVision(
  apiKey: string,
  references: CreativeReferenceImage[],
): Promise<ReferenceDna> {
  const dataUrls = (
    await resolveCreativeReferenceDataUrls(
      references.slice(0, MAX_REFERENCE_DNA_IMAGES),
    )
  ).slice(0, MAX_REFERENCE_DNA_IMAGES);

  if (dataUrls.length === 0) {
    throw new Error(
      "Could not load any creative reference images for analysis.",
    );
  }

  const prompt = buildReferenceDnaPrompt(dataUrls.length);

  console.log("[gemini] request", {
    feature: "reference-dna",
    imageCount: dataUrls.length,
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

  const payload = (await response.json()) as GeminiVisionResponse;

  console.log("[gemini] response", {
    feature: "reference-dna",
    ok: response.ok,
    status: response.status,
    content: payload.candidates?.[0]?.content?.parts?.[0]?.text ?? null,
    apiError: payload.error?.message ?? null,
  });

  if (!response.ok) {
    throw new Error(
      payload.error?.message ??
        `Reference DNA analysis failed (${response.status}).`,
    );
  }

  const content = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!content) {
    throw new Error("Reference DNA analysis returned no result.");
  }

  const parsed = parseReferenceDnaPayload(content);
  return normalizeReferenceDnaPayload(parsed, dataUrls.length);
}
