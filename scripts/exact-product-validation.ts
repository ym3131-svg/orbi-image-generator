/**
 * Exact Product validation — Nagare Pendant
 * Usage: npx tsx scripts/exact-product-validation.ts
 */
import { readFileSync, existsSync } from "node:fs";
import { mkdir, writeFile as writeFileAsync } from "node:fs/promises";
import path from "node:path";
import { removeProductBackground } from "../lib/backgroundRemoval";
import { compositeExactProduct } from "../lib/productComposite";
import {
  buildProductFidelityMeta,
  buildProductFidelityRetryPrompt,
  MAX_FIDELITY_RETRIES,
  partitionFidelityAttempts,
  selectBestFidelityAttempt,
  shouldRetryProductMatch,
  type FidelityAttemptCandidate,
} from "../lib/productFidelityRetry";
import { finalizeProductImages } from "../lib/productImageAssets";
import { readLocalImageAsDataUrl } from "../lib/productImageStorage";
import {
  getPrimaryProductImage,
  type ExactProductAsset,
} from "../lib/exactProduct";
import type { ProductImage, ProductMemory } from "../lib/productMemory";
import { buildPreserveFeatures } from "../lib/productMemory";
import {
  buildProductPreservationStatus,
  toProductPreservationRecord,
} from "../lib/productPreservation";
import { scoreProductMatchWithVision } from "../lib/productMatchScore.server";
import { generatePrompts } from "../lib/promptGenerator";
import { createOpenAIProvider } from "../lib/providers/openai";
import type { ProductVisualDna } from "../lib/productVisualDna";

const OUTPUT_COUNT = 4;
const OUTPUT_DIR = path.join(
  process.cwd(),
  "public",
  "validation",
  "nagare-pendant-exact",
);

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function nagareVisualDna(): ProductVisualDna {
  return {
    category: "Sculptural pendant jewelry",
    silhouette: "Fluid organic drop with a single curved focal point",
    proportions: "Compact pendant scale with a longer vertical drop than width",
    construction: "Single sculpted metal form suspended from a cord",
    materials: "Oxidized sterling silver with matte finish, black silk cord",
    finishes: "Matte oxidized surface with soft gunmetal patina",
    colors: "Charcoal silver, deep black cord, muted gunmetal tones",
    distinguishingFeatures:
      "Water-inspired curve, oxidized matte surface, minimal cord attachment",
    surfaceDna: {
      metalType: "silver",
      glossLevel: "matte",
      translucency: "opaque",
      pearlLuster: "none",
      gemstoneSpecularity: "none",
      reflectiveMaterial: "matte material",
    },
    sourceImageUrls: [],
    analyzedAt: Date.now(),
  };
}

function nagareProductMemory(visualDna: ProductVisualDna): ProductMemory {
  return {
    confidence: 93,
    preserveFeatures: buildPreserveFeatures(visualDna),
    analyzedAt: Date.now(),
  };
}

function buildProductImagesFromDisk(): ProductImage[] {
  const slug = "nagare-pendant";
  const folder = path.join(process.cwd(), "public", "products", slug);
  const images: ProductImage[] = [];

  for (let index = 1; index <= 7; index += 1) {
    const localPath = `/products/${slug}/image-${index}.jpg`;
    const absolute = path.join(folder, `image-${index}.jpg`);
    if (!existsSync(absolute)) continue;

    images.push({
      id: `img-${index}`,
      url: localPath,
      localPath,
      score: index === 1 ? 100 : 90 - index,
      role: index === 1 ? "front" : index <= 4 ? "angle" : "detail",
      enabled: true,
      isPrimary: index === 1,
    });
  }

  return finalizeProductImages(images);
}

async function prepareCutout(
  primary: ProductImage,
  visualDna: ProductVisualDna,
): Promise<ExactProductAsset> {
  const productSlug = "nagare-pendant";
  const folder = path.join(process.cwd(), "public", "products", productSlug);
  await mkdir(folder, { recursive: true });

  const dataUrl = await readLocalImageAsDataUrl(primary.localPath!);
  if (!dataUrl) throw new Error("Could not read primary image.");
  const sourceBuffer = Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
  const cutoutBuffer = await removeProductBackground(sourceBuffer);
  const cutoutFilename = "exact-product-cutout.png";
  const cutoutAbsolute = path.join(folder, cutoutFilename);
  await writeFileAsync(cutoutAbsolute, cutoutBuffer);

  return {
    primaryImageId: primary.id,
    sourcePath: primary.localPath!,
    masterAssetPath: primary.localPath!,
    cutoutPath: `/products/${productSlug}/${cutoutFilename}`,
    preparedAt: Date.now(),
    lockedAttributes: {
      silhouette: visualDna.silhouette,
      materials: visualDna.materials,
      colors: visualDna.colors,
      construction: visualDna.construction,
      proportions: visualDna.proportions,
    },
  };
}

async function saveDataUrl(dataUrl: string, filepath: string) {
  const base64 = dataUrl.split(",")[1];
  if (!base64) throw new Error("Invalid data URL");
  await writeFileAsync(filepath, Buffer.from(base64, "base64"));
}

type SlotResult = {
  index: number;
  prompt: string;
  src: string;
  filePath: string;
  productMatchScore: Awaited<ReturnType<typeof scoreProductMatchWithVision>>;
  productPreservation: ReturnType<typeof toProductPreservationRecord>;
  productFidelity: ReturnType<typeof buildProductFidelityMeta>;
  retryCount: number;
};

async function generateSlot(input: {
  apiKey: string;
  index: number;
  prompt: string;
  cutoutPath: string;
  primary: ProductImage;
  preserveFeatures: string[];
}): Promise<SlotResult> {
  const provider = createOpenAIProvider(input.apiKey);
  let currentPrompt = input.prompt;
  const attempts: FidelityAttemptCandidate[] = [];

  for (let attempt = 0; attempt <= MAX_FIDELITY_RETRIES; attempt += 1) {
    console.log(
      `[validation] slot ${input.index + 1} attempt ${attempt + 1}/${MAX_FIDELITY_RETRIES + 1}`,
    );

    const [generated] = await provider.generateImages({
      prompts: [currentPrompt],
      aspectRatio: "1:1",
      outputQuality: "2k",
    });

    const composited = await compositeExactProduct(
      generated.src,
      input.cutoutPath,
    );

    const productMatchScore = await scoreProductMatchWithVision(
      input.apiKey,
      input.primary,
      composited,
      { preserveFeatures: input.preserveFeatures },
    );

    attempts.push({
      attemptNumber: attempt + 1,
      src: composited,
      prompt: currentPrompt,
      productMatchScore,
    });

    if (
      !shouldRetryProductMatch(productMatchScore.overallScore) ||
      attempt >= MAX_FIDELITY_RETRIES
    ) {
      break;
    }

    currentPrompt = buildProductFidelityRetryPrompt(
      input.prompt,
      productMatchScore.issues,
      input.preserveFeatures,
    );
  }

  const best = selectBestFidelityAttempt(attempts);
  if (!best) throw new Error(`Slot ${input.index + 1} produced no result.`);

  const partitioned = partitionFidelityAttempts(attempts, best);
  const productFidelity = buildProductFidelityMeta({
    retryCount: partitioned.retryCount,
    bestScore: best.productMatchScore.overallScore,
    allScores: partitioned.allScores,
    previousAttempts: partitioned.previousAttempts,
  });

  const filePath = path.join(OUTPUT_DIR, `output-${input.index + 1}.png`);
  await saveDataUrl(best.src, filePath);

  return {
    index: input.index,
    prompt: best.prompt,
    src: best.src,
    filePath,
    productMatchScore: best.productMatchScore,
    productPreservation: toProductPreservationRecord(
      best.productMatchScore.overallScore,
    ),
    productFidelity,
    retryCount: productFidelity.retryCount,
  };
}

function mapProblemFlags(issues: string[]) {
  const text = issues.join(" ").toLowerCase();
  return {
    floatingProduct:
      /float|hover|suspend|no contact|ungrounded|detach/.test(text),
    incorrectShadow: /shadow/.test(text),
    cutoutEdges: /edge|halo|fringe|cutout|mask|outline|artifact/.test(text),
    inconsistentLighting: /light|lighting|illumination|exposure/.test(text),
    obviousCompositing: /composite|paste|fake|unnatural|overlay|photoshop/.test(
      text,
    ),
  };
}

async function main() {
  loadEnvLocal();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      "OPENAI_API_KEY is required. Add it to .env.local before running validation.",
    );
    process.exit(1);
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  const visualDna = nagareVisualDna();
  const productMemory = nagareProductMemory(visualDna);
  const productImages = buildProductImagesFromDisk();
  const primary = getPrimaryProductImage(productImages);

  if (!primary) {
    throw new Error("No product images found in public/products/nagare-pendant/");
  }

  console.log("[validation] preparing exact product cutout…");
  const exactAsset = await prepareCutout(primary, visualDna);

  const prompts = generatePrompts({
    workspace: {
      name: "YORU",
      websiteUrl: "https://yoru.studio",
      brandDescription:
        "Contemporary jewelry with Japanese-inspired aesthetics and quiet elegance.",
      aestheticKeywords:
        "minimal, serene, flowing lines, wabi-sabi, silver tones, negative space",
      avoidKeywords:
        "cluttered, flashy, neon, busy backgrounds, loud colors, heavy ornamentation",
      materials: "sterling silver, oxidized silver, silk cord",
    },
    product: {
      name: "Nagare Pendant",
      productDescription:
        "Fluid silver pendant inspired by flowing water, suspended on a minimal silk cord.",
      materials: "oxidized sterling silver, black silk cord",
      visualDetails:
        "organic curved silhouette, matte oxidized finish, single focal drop shape",
      themes: "movement, water, stillness, Japanese craft",
      avoidKeywords: "sharp geometric angles, gold plating, gemstone accents",
      productVisualDna: visualDna,
      productMemory,
      productImages,
    },
    productFidelity: "preservation",
    visualDnaReferences: [],
    creativeType: "product-photography",
    visualDirection: "clean-minimal",
    outputQuality: "2k",
    aspectRatio: "1:1",
    outputCount: 6,
    generationMode: "production",
    notes: "",
  }).slice(0, OUTPUT_COUNT);

  console.log("[validation] generating", prompts.length, "exact product outputs…");

  const results: SlotResult[] = [];
  for (let index = 0; index < prompts.length; index += 1) {
    results.push(
      await generateSlot({
        apiKey,
        index,
        prompt: prompts[index]!,
        cutoutPath: exactAsset.cutoutPath,
        primary,
        preserveFeatures: productMemory.preserveFeatures,
      }),
    );
  }

  const enabledImages = productImages.filter((image) => image.enabled);
  const report = {
    product: "Nagare Pendant",
    settings: {
      mode: "exact",
      provider: "openai",
      outputs: OUTPUT_COUNT,
      productPreservation: true,
    },
    sourceImages: {
      totalDownloaded: productImages.length,
      enabled: enabledImages.length,
      primaryImage: primary.localPath ?? primary.url,
    },
    preservation: results.map((result) => ({
      output: result.index + 1,
      preserved: result.productPreservation.preserved,
      verification: buildProductPreservationStatus(
        result.productMatchScore.overallScore,
      ).label,
      score: result.productMatchScore.overallScore,
    })),
    safety: results.map((result) => ({
      output: result.index + 1,
      retryCount: result.retryCount,
      verificationScore: result.productMatchScore.overallScore,
      issues: result.productMatchScore.issues,
    })),
    outputs: results.map((result) => ({
      index: result.index + 1,
      file: result.filePath.replace(process.cwd(), ""),
      problems: mapProblemFlags(result.productMatchScore.issues),
    })),
  };

  const reportPath = path.join(OUTPUT_DIR, "report.json");
  await writeFileAsync(reportPath, JSON.stringify(report, null, 2));

  console.log("\n=== EXACT PRODUCT VALIDATION REPORT ===\n");
  console.log(JSON.stringify(report, null, 2));
  console.log("\nImages saved to:", OUTPUT_DIR);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
