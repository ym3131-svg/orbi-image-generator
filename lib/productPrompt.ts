import { buildProductSurfaceLockBlock } from "@/lib/productSurfaceLock";
import { buildProductImageReferencePrompt } from "@/lib/productImageAssets";
import type { ProductFidelity, ProductImage, ProductMemory } from "@/lib/productMemory";
import type { ProductVisualDna } from "@/lib/productVisualDna";
import { hasProductMemory } from "@/lib/productMemory";
import { hasProductVisualDna } from "@/lib/productVisualDna";

export function buildProductSourceOfTruthBlock(input: {
  productName: string;
  productVisualDna?: ProductVisualDna | null;
  productMemory?: ProductMemory | null;
  productImages?: ProductImage[];
  productFidelity: ProductFidelity;
}): string {
  const { productVisualDna, productMemory, productImages, productFidelity } =
    input;

  if (!productVisualDna || !hasProductVisualDna(productVisualDna)) {
    return "";
  }

  const preserveList =
    productMemory && hasProductMemory(productMemory)
      ? productMemory.preserveFeatures.slice(0, 8).join(", ")
      : [
          productVisualDna.silhouette,
          productVisualDna.proportions,
          productVisualDna.construction,
          productVisualDna.materials,
          productVisualDna.colors,
          productVisualDna.distinguishingFeatures,
        ]
          .filter(Boolean)
          .join(", ");

  const fidelityLine =
    productFidelity === "preservation"
      ? "The product must remain visually identical."
      : productFidelity === "photography"
        ? "Photograph the exact same physical product with only scene changes."
        : "Preserve core product identity while allowing minor visual flexibility.";

  const redesignRule =
    productFidelity === "preservation"
      ? "Do not redesign, simplify, reinterpret, or invent the product."
      : productFidelity === "photography"
        ? "Do not redesign, simplify, reinterpret, or invent the product."
        : "Do not invent a different product.";

  const referencePriority = buildProductImageReferencePrompt(
    productImages ?? [],
  );

  const surfaceLock =
    productFidelity === "preservation" || productFidelity === "photography"
      ? buildProductSurfaceLockBlock({
          productLabel: input.productName.trim(),
          surfaceDna: productVisualDna?.surfaceDna,
          preserveFeatures: productMemory?.preserveFeatures,
          finishes: productVisualDna?.finishes,
        })
      : "";

  return [
    "PRODUCT SOURCE OF TRUTH.",
    `This ${input.productName.trim()} has already been analyzed.`,
    referencePriority,
    surfaceLock,
    "Preserve shape, proportions, construction, materials, colors, gloss, texture, surface finish, and distinguishing features.",
    preserveList ? `Preserve: ${preserveList}.` : "",
    redesignRule,
    "Only change lighting, environment, camera, and composition.",
    fidelityLine,
    "Depict THIS exact product photographed differently — not a new product inspired by it.",
  ]
    .filter(Boolean)
    .join(" ");
}
