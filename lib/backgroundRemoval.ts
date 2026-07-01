const REMOVE_BG_API_URL = "https://api.remove.bg/v1.0/removebg";
const WHITE_THRESHOLD = 245;
const WHITE_SPREAD = 18;

function resolveRemoveBgKey(): string | null {
  const key = process.env.REMOVE_BG_API_KEY?.trim();
  return key || null;
}

async function removeBackgroundWithRemoveBg(
  imageBuffer: Buffer,
): Promise<Buffer | null> {
  const apiKey = resolveRemoveBgKey();
  if (!apiKey) return null;

  const formData = new FormData();
  formData.append(
    "image_file",
    new Blob([Uint8Array.from(imageBuffer)], { type: "image/png" }),
    "product.png",
  );
  formData.append("size", "auto");
  formData.append("format", "png");

  const response = await fetch(REMOVE_BG_API_URL, {
    method: "POST",
    headers: {
      "X-Api-Key": apiKey,
    },
    body: formData,
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) return null;

  return Buffer.from(await response.arrayBuffer());
}

async function removeBackgroundWithSharp(imageBuffer: Buffer): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const image = sharp(imageBuffer).ensureAlpha();
  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);

  for (let i = 0; i < pixels.length; i += info.channels) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    const isNearWhite =
      min >= WHITE_THRESHOLD - WHITE_SPREAD && max - min <= WHITE_SPREAD;

    if (isNearWhite) {
      pixels[i + 3] = 0;
    }
  }

  return sharp(pixels, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();
}

export async function removeProductBackground(
  imageBuffer: Buffer,
): Promise<Buffer> {
  const apiResult = await removeBackgroundWithRemoveBg(imageBuffer);
  if (apiResult) return apiResult;

  return removeBackgroundWithSharp(imageBuffer);
}
