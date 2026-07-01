import type { AspectRatio } from "@/lib/promptGenerator";
import type { PromptGeneratorInput } from "@/lib/promptGenerator";
import { isPreservationMode } from "@/lib/productFidelity";
import type { ProductFidelity } from "@/lib/productMemory";
import { extractVisualDnaCues } from "@/lib/visualDna";
import {
  buildObjectPhotographyProfilePrompt,
  buildPhotographyCameraPhrase,
  pickBestPhotographyProfile,
  resolvePhotographyComposition,
} from "@/lib/photographyProfile";

export const ASPECT_RATIO_SCENE_HINTS: Record<AspectRatio, string> = {
  "1:1": "square frame with centered empty placement zone for compositing",
  "4:5": "vertical portrait frame with lower-center empty placement zone for compositing",
  "16:9": "wide cinematic frame with lower-third empty placement zone for compositing",
  "9:16": "tall vertical frame with middle empty placement zone for compositing",
};

const SCENE_ONLY_COMPOSITIONS = [
  "centered empty product placement zone with balanced negative space",
  "lower-third empty placement zone with clean backdrop and contact shadow area",
  "minimal scene with a reserved central pedestal area and no objects",
  "symmetrical empty stage with generous surrounding negative space",
];

const SCENE_ONLY_LIGHTING = [
  "soft diffused studio lighting with gentle wrap-around shadows in the placement zone",
  "natural window light from the left creating soft directional falloff and floor shadows",
  "warm golden-hour sunlight with long delicate shadows beneath the placement zone",
  "dramatic rim lighting separating the backdrop from the foreground",
  "high-key lighting on a seamless neutral backdrop with subtle surface reflections",
  "moody low-key lighting with controlled contrast and grounded shadow falloff",
];

const SCENE_ONLY_ENVIRONMENTS = [
  "on a matte stone surface with subtle texture and realistic contact shadow",
  "against a seamless gradient backdrop with soft floor reflection",
  "on a warm wooden surface with visible grain and natural shadow",
  "on a minimalist concrete shelf with ambient occlusion beneath the placement zone",
  "surrounded by soft shadow gradients with no visible horizon",
  "against a textured plaster wall in soft neutral tones",
];

export function isExactProductMode(
  fidelity: ProductFidelity | undefined,
): boolean {
  return isPreservationMode(fidelity);
}

function ensureSentence(text: string): string {
  const trimmed = text.trim().replace(/\.$/, "");
  return trimmed ? `${trimmed}.` : "";
}

function enforceWordRange(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  const words = normalized.split(/\s+/).filter(Boolean);
  const trimmed = words.slice(0, 100).join(" ");
  return trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
}

export function buildExactSceneVariation(
  input: PromptGeneratorInput,
  promptIndex: number,
): string {
  const dna = extractVisualDnaCues(input.visualDnaReferences);
  const photographyProfile = pickBestPhotographyProfile(
    input.visualDnaReferences,
    {
      name: input.product.name,
      category: input.product.productVisualDna?.category,
      materials:
        input.product.productVisualDna?.materials ?? input.product.materials,
    },
  )?.photographyProfile;
  const composition = resolvePhotographyComposition(
    photographyProfile,
    dna.composition,
    SCENE_ONLY_COMPOSITIONS[promptIndex % SCENE_ONLY_COMPOSITIONS.length],
  );
  const objectPhotography = buildObjectPhotographyProfilePrompt(
    input.visualDnaReferences,
    {
      name: input.product.name,
      category: input.product.productVisualDna?.category,
      materials:
        input.product.productVisualDna?.materials ?? input.product.materials,
    },
  );
  const lighting =
    dna.lighting ||
    SCENE_ONLY_LIGHTING[promptIndex % SCENE_ONLY_LIGHTING.length];
  const camera = buildPhotographyCameraPhrase(
    photographyProfile,
    "environment-only framing with no central object",
  );
  const environment =
    dna.background ||
    SCENE_ONLY_ENVIRONMENTS[promptIndex % SCENE_ONLY_ENVIRONMENTS.length];
  const aspectHint = ASPECT_RATIO_SCENE_HINTS[input.aspectRatio];

  const sentences = [
    ensureSentence("PRODUCT PRESERVATION MODE — scene generation only"),
    ensureSentence(
      "The real product is a locked master asset and will be composited later — never generate, redraw, or reinterpret it",
    ),
    ensureSentence(
      `Generate only the environment for ${input.product.name}: backdrop, lighting, shadows, reflections, and composition`,
    ),
    ensureSentence(
      "Do not generate any product, jewelry, packaging, logo, hands, props, or central object",
    ),
    ensureSentence(
      "Leave a clean empty placement zone with realistic contact shadow and surface reflection where the preserved product cutout will be photographed in",
    ),
    ensureSentence(composition),
    ensureSentence(camera),
    ensureSentence(lighting),
    objectPhotography
      ? ensureSentence(
          `${objectPhotography} Apply only to the scene surfaces — not to any product`,
        )
      : "",
    ensureSentence(environment),
    ensureSentence(aspectHint),
    input.notes.trim() ? ensureSentence(input.notes.trim()) : "",
    ensureSentence(
      "The AI photographs the product by compositing it — it must never redraw the product",
    ),
  ].filter(Boolean);

  return enforceWordRange(sentences.join(" "));
}
