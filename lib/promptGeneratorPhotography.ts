import type { PromptGeneratorInput } from "@/lib/promptGenerator";
import { extractVisualDnaCues } from "@/lib/visualDna";
import {
  buildObjectPhotographyProfilePrompt,
  buildPhotographyCameraPhrase,
  pickBestPhotographyProfile,
  resolvePhotographyComposition,
} from "@/lib/photographyProfile";
import { buildLockedProductAttributes } from "@/lib/productPreservation";
import { buildProductSurfaceLockBlock } from "@/lib/productSurfaceLock";
import { hasProductMemory } from "@/lib/productMemory";

export const PRODUCT_PHOTOGRAPHY_CORE = `The exact same physical product shown in the references must be photographed.

Preserve:
- proportions
- colors
- materials
- textures
- surface finish and gloss
- reflectivity and specular character
- gemstone and pearl appearance
- construction
- distinguishing features

Only lighting, environment, composition, camera, styling, and atmosphere may change.`;

const PHOTOGRAPHY_COMPOSITIONS = [
  "centered hero composition with balanced negative space around the product",
  "three-quarter angle with the product grounded on a realistic surface",
  "close editorial crop that keeps the full product silhouette readable",
  "minimal composition with the product isolated against a clean backdrop",
  "lifestyle placement with the product as the clear focal subject",
];

const PHOTOGRAPHY_LIGHTING = [
  "soft diffused studio lighting with gentle wrap-around shadows",
  "natural window light from the left with realistic falloff",
  "warm golden-hour sunlight with delicate grounded shadows",
  "dramatic rim lighting separating the product from the background",
  "high-key lighting on a seamless neutral backdrop with subtle reflections",
  "moody low-key lighting with controlled contrast and grounded shadows",
];

const PHOTOGRAPHY_ENVIRONMENTS = [
  "on a matte stone surface with subtle texture",
  "against a seamless gradient backdrop with soft floor reflection",
  "on a warm wooden surface with visible grain",
  "on a minimalist concrete shelf with ambient occlusion beneath the product",
  "in a quiet studio scene with soft shadow gradients",
  "against a textured plaster wall in soft neutral tones",
];

function ensureSentence(text: string): string {
  const trimmed = text.trim().replace(/\.$/, "");
  return trimmed ? `${trimmed}.` : "";
}

function enforceWordRange(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  const words = normalized.split(/\s+/).filter(Boolean);
  const trimmed = words.slice(0, 120).join(" ");
  return trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
}

function buildPreserveFeatureLines(input: PromptGeneratorInput): string {
  const locked = buildLockedProductAttributes(input.product.productVisualDna);
  const distinguishingFeatures =
    input.product.productVisualDna?.distinguishingFeatures?.trim() ?? "";
  const fromMemory =
    input.product.productMemory && hasProductMemory(input.product.productMemory)
      ? input.product.productMemory.preserveFeatures.slice(0, 10)
      : [];

  const features = [
    ...fromMemory,
    locked.proportions,
    locked.colors,
    locked.materials,
    locked.construction,
    input.product.productVisualDna?.finishes?.trim(),
    distinguishingFeatures,
  ].filter((item): item is string => Boolean(item));

  const unique = [...new Set(features.map((item) => item.trim()))].slice(0, 10);
  if (unique.length === 0) return "";

  return unique.map((feature) => `- ${feature}`).join("\n");
}

export function buildPhotographyVariation(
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
    PHOTOGRAPHY_COMPOSITIONS[promptIndex % PHOTOGRAPHY_COMPOSITIONS.length],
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
    PHOTOGRAPHY_LIGHTING[promptIndex % PHOTOGRAPHY_LIGHTING.length];
  const camera = buildPhotographyCameraPhrase(
    photographyProfile,
    "professional product photography framing",
  );
  const environment =
    dna.background ||
    PHOTOGRAPHY_ENVIRONMENTS[promptIndex % PHOTOGRAPHY_ENVIRONMENTS.length];
  const preserveLines = buildPreserveFeatureLines(input);
  const surfaceLock = buildProductSurfaceLockBlock({
    productLabel: input.product.name,
    surfaceDna: input.product.productVisualDna?.surfaceDna,
    preserveFeatures: input.product.productMemory?.preserveFeatures,
    finishes: input.product.productVisualDna?.finishes,
  });

  const sentences = [
    ensureSentence("PRODUCT PHOTOGRAPHY MODE"),
    PRODUCT_PHOTOGRAPHY_CORE,
    surfaceLock,
    preserveLines
      ? `Additional preserveFeatures:\n${preserveLines}`
      : "",
    ensureSentence(
      `Photograph ${input.product.name} as a real camera capture — not an illustration, render, or redesign`,
    ),
    ensureSentence(composition),
    ensureSentence(camera),
    ensureSentence(lighting),
    objectPhotography ? ensureSentence(objectPhotography) : "",
    ensureSentence(environment),
    input.notes.trim() ? ensureSentence(input.notes.trim()) : "",
    ensureSentence(
      "Do not use compositing, cutouts, background removal, or isolated product PNGs",
    ),
    ensureSentence(
      "Use the attached reference images as the source of truth for the exact physical product",
    ),
  ].filter(Boolean);

  return enforceWordRange(sentences.join(" "));
}
