import { requireApiAuth } from "@/lib/apiAuth.server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ensureError } from "@/lib/ensureError";
import { removeProductBackground } from "@/lib/backgroundRemoval";
import { readLocalImageAsDataUrl } from "@/lib/productImageStorage";
import {
  EXACT_PRODUCT_CUTOUT_FILENAME,
  exactProductAssetIsCurrent,
  getPrimaryProductImage,
  normalizeExactProductAsset,
  validateExactProductRequirements,
  type ExactProductAsset,
} from "@/lib/exactProduct";
import { buildLockedProductAttributes } from "@/lib/productPreservation";
import { productSlugFromUrl } from "@/lib/productMemory";
import type { ProductImage } from "@/lib/productMemory";
import { normalizeProductImages } from "@/lib/productMemory";
import {
  normalizeProductVisualDna,
  type ProductVisualDna,
} from "@/lib/productVisualDna";
import { NextResponse } from "next/server";

export type PrepareExactProductRequest = {
  productUrl: string;
  productId?: string;
  productImages: ProductImage[];
  productVisualDna?: ProductVisualDna;
  exactProductAsset?: ExactProductAsset;
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as PrepareExactProductRequest;
    const { productUrl, productId, productImages, productVisualDna, exactProductAsset } =
      body;

    const images = normalizeProductImages(productImages);
    const primary = getPrimaryProductImage(images);

    if (!primary) {
      const validationError = validateExactProductRequirements({
        productUrl,
        productImages: images,
      });
      const reason = validationError ?? "No enabled source images";
      console.log("[prepare-exact-product]", reason);
      throw new Error(
        "Choose and enable a primary product image before Exact Product mode.",
      );
    }

    const sourcePath = primary.localPath || primary.url;
    const normalizedAsset = normalizeExactProductAsset(exactProductAsset);

    if (exactProductAssetIsCurrent(normalizedAsset, primary)) {
      return NextResponse.json({
        exactProductAsset: normalizedAsset,
        reused: true,
      });
    }

    const productSlug = productSlugFromUrl(
      productUrl?.trim() || "product",
      productId?.trim() || "product",
    );
    const folder = path.join(process.cwd(), "public", "products", productSlug);
    await mkdir(folder, { recursive: true });

    let sourceBuffer: Buffer;
    if (primary.localPath) {
      const dataUrl = await readLocalImageAsDataUrl(primary.localPath);
      if (!dataUrl) {
        throw new Error("Could not load the primary product image.");
      }
      sourceBuffer = Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
    } else {
      const response = await fetch(primary.url, {
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        throw new Error(`Failed to download primary product image (${response.status}).`);
      }
      sourceBuffer = Buffer.from(await response.arrayBuffer());
    }

    const cutoutBuffer = await removeProductBackground(sourceBuffer);
    const cutoutAbsolutePath = path.join(folder, EXACT_PRODUCT_CUTOUT_FILENAME);
    await writeFile(cutoutAbsolutePath, cutoutBuffer);

    const cutoutPath = `/products/${productSlug}/${EXACT_PRODUCT_CUTOUT_FILENAME}`;
    const visualDna = normalizeProductVisualDna(productVisualDna);
    const asset: ExactProductAsset = {
      primaryImageId: primary.id,
      sourcePath,
      masterAssetPath: sourcePath,
      cutoutPath,
      preparedAt: Date.now(),
      lockedAttributes: buildLockedProductAttributes(visualDna),
    };

    console.log("[prepare-exact-product] cutout saved", {
      productSlug,
      primaryImageId: primary.id,
      cutoutPath,
    });

    return NextResponse.json({
      exactProductAsset: asset,
      reused: false,
    });
  } catch (error) {
    console.error("SERVER ERROR:", error);
    const err = ensureError(error);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
