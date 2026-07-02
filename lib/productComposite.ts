import { readFile } from "node:fs/promises";
import { getImageStorage } from "@/lib/imageStorage.server";

async function loadSceneBuffer(sceneSrc: string): Promise<Buffer> {
  if (sceneSrc.startsWith("data:")) {
    const base64 = sceneSrc.split(",")[1];
    if (!base64) {
      throw new Error("Invalid scene image data URL.");
    }
    return Buffer.from(base64, "base64");
  }

  const response = await fetch(sceneSrc, {
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(`Failed to load scene image (${response.status}).`);
  }

  return Buffer.from(await response.arrayBuffer());
}

export async function compositeExactProduct(
  sceneSrc: string,
  cutoutPath: string,
  cwd = process.cwd(),
): Promise<string> {
  const sharp = (await import("sharp")).default;
  const sceneBuffer = await loadSceneBuffer(sceneSrc);
  const cutoutBuffer = cutoutPath.startsWith("/")
    ? await getImageStorage(cwd).read(cutoutPath)
    : await readFile(cutoutPath);

  if (!cutoutBuffer) {
    throw new Error(`Exact product cutout not found: ${cutoutPath}`);
  }

  const sceneMeta = await sharp(sceneBuffer).metadata();
  const width = sceneMeta.width ?? 1024;
  const height = sceneMeta.height ?? 1024;
  const productMaxWidth = Math.round(width * 0.58);

  const resizedCutout = await sharp(cutoutBuffer)
    .resize({
      width: productMaxWidth,
      fit: "inside",
      withoutEnlargement: false,
    })
    .ensureAlpha()
    .toBuffer();

  const cutoutMeta = await sharp(resizedCutout).metadata();
  const cutoutWidth = cutoutMeta.width ?? productMaxWidth;
  const cutoutHeight = cutoutMeta.height ?? productMaxWidth;
  const left = Math.max(0, Math.round((width - cutoutWidth) / 2));
  const top = Math.max(0, Math.round((height - cutoutHeight) / 2));

  const output = await sharp(sceneBuffer)
    .resize(width, height, { fit: "cover" })
    .composite([
      {
        input: resizedCutout,
        left,
        top,
      },
    ])
    .png()
    .toBuffer();

  return `data:image/png;base64,${output.toString("base64")}`;
}
