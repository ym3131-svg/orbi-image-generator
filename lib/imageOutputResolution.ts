import { ensureError } from "@/lib/ensureError";
import type { OutputQuality } from "@/lib/promptGenerator";
import { minLongestSideForQuality } from "@/lib/outputQualitySettings";
import type { ImageDimensions } from "@/lib/imageOutputResolution.types";

export type { ImageDimensions } from "@/lib/imageOutputResolution.types";

function isDataUrl(src: string): boolean {
  return src.trim().startsWith("data:");
}

function decodeDataUrlToBuffer(src: string): Buffer {
  const commaIndex = src.indexOf(",");
  if (commaIndex === -1) {
    throw new Error("Invalid data URL: missing comma separator.");
  }

  const payload = src.slice(commaIndex + 1).replace(/\s+/g, "");
  if (!payload) {
    throw new Error("Invalid data URL: empty base64 payload.");
  }

  const buffer = Buffer.from(payload, "base64");
  if (buffer.length === 0) {
    throw new Error("Invalid data URL: decoded buffer is empty.");
  }

  return buffer;
}

async function loadImageBuffer(src: string): Promise<Buffer> {
  const trimmed = src.trim();

  if (isDataUrl(trimmed)) {
    return decodeDataUrlToBuffer(trimmed);
  }

  const response = await fetch(trimmed);
  if (!response.ok) {
    throw new Error(`Could not fetch image (${response.status}).`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function readImageDimensionsFromBuffer(
  buffer: Buffer,
  inputIsDataUrl: boolean,
): Promise<ImageDimensions | null> {
  const bufferLength = buffer.length;

  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(buffer).metadata();

    console.log("[generation] readImageDimensions", {
      isDataUrl: inputIsDataUrl,
      bufferLength,
      metadata: {
        width: meta.width ?? null,
        height: meta.height ?? null,
        format: meta.format ?? null,
      },
      error: null,
    });

    if (!meta.width || !meta.height) {
      return null;
    }

    return { width: meta.width, height: meta.height };
  } catch (error) {
    console.error("[generation] readImageDimensions", {
      isDataUrl: inputIsDataUrl,
      bufferLength,
      metadata: null,
      error: ensureError(error).message,
    });
    return null;
  }
}

export async function readImageDimensions(
  src: string,
): Promise<ImageDimensions | null> {
  const trimmed = src.trim();
  const dataUrl = isDataUrl(trimmed);

  try {
    const buffer = await loadImageBuffer(trimmed);
    return readImageDimensionsFromBuffer(buffer, dataUrl);
  } catch (error) {
    console.error("[generation] readImageDimensions", {
      isDataUrl: dataUrl,
      bufferLength: null,
      metadata: null,
      error: ensureError(error).message,
    });
    return null;
  }
}

async function upscaleImageBuffer(
  buffer: Buffer,
  targetLongestSide: number,
): Promise<{ buffer: Buffer; dimensions: ImageDimensions }> {
  const sharp = (await import("sharp")).default;
  const meta = await sharp(buffer).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const longest = Math.max(width, height);

  if (longest <= 0 || longest >= targetLongestSide) {
    return { buffer, dimensions: { width, height } };
  }

  const scale = targetLongestSide / longest;
  const nextWidth = Math.max(1, Math.round(width * scale));
  const nextHeight = Math.max(1, Math.round(height * scale));
  const resized = await sharp(buffer)
    .resize(nextWidth, nextHeight, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();

  return {
    buffer: resized,
    dimensions: { width: nextWidth, height: nextHeight },
  };
}

function bufferToPngDataUrl(buffer: Buffer): string {
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

export function logRequestedOutputQuality(input: {
  outputQuality: OutputQuality;
  provider: string;
}): void {
  console.log("[generation] requested quality", {
    quality: input.outputQuality,
    targetLongestSide: minLongestSideForQuality(input.outputQuality),
    provider: input.provider,
  });
}

export function logProviderOutput(input: {
  provider: string;
  index: number;
  dimensions: ImageDimensions | null;
}): void {
  console.log("[generation] provider output", {
    provider: input.provider,
    index: input.index,
    width: input.dimensions?.width ?? null,
    height: input.dimensions?.height ?? null,
  });
}

export function logUpscaledOutput(input: {
  provider: string;
  index: number;
  dimensions: ImageDimensions | null;
  skipped?: boolean;
  reason?: string;
}): void {
  console.log("[generation] upscaled output", {
    provider: input.provider,
    index: input.index,
    width: input.dimensions?.width ?? null,
    height: input.dimensions?.height ?? null,
    skipped: input.skipped ?? false,
    reason: input.reason ?? null,
  });
}

export function logSavedOutput(input: {
  provider: string;
  index: number;
  dimensions: ImageDimensions | null;
}): void {
  console.log("[generation] saved output", {
    provider: input.provider,
    index: input.index,
    width: input.dimensions?.width ?? null,
    height: input.dimensions?.height ?? null,
  });
}

/** @deprecated Use logProviderOutput */
export const logProviderOutputSize = logProviderOutput;

export async function upscaleToOutputQuality(input: {
  src: string;
  outputQuality: OutputQuality;
  provider: string;
  index: number;
}): Promise<string> {
  const targetLongestSide = minLongestSideForQuality(input.outputQuality);
  const trimmed = input.src.trim();
  const dataUrl = isDataUrl(trimmed);

  let sourceBuffer: Buffer;
  try {
    sourceBuffer = await loadImageBuffer(trimmed);
  } catch (error) {
    const message = ensureError(error).message;
    console.error("[generation] readImageDimensions", {
      isDataUrl: dataUrl,
      bufferLength: null,
      metadata: null,
      error: message,
    });
    logUpscaledOutput({
      provider: input.provider,
      index: input.index,
      dimensions: null,
      skipped: true,
      reason: "dimensions-unavailable",
    });
    logSavedOutput({
      provider: input.provider,
      index: input.index,
      dimensions: null,
    });
    return input.src;
  }

  const currentDimensions = await readImageDimensionsFromBuffer(
    sourceBuffer,
    dataUrl,
  );

  if (!currentDimensions) {
    logUpscaledOutput({
      provider: input.provider,
      index: input.index,
      dimensions: null,
      skipped: true,
      reason: "dimensions-unavailable",
    });
    logSavedOutput({
      provider: input.provider,
      index: input.index,
      dimensions: null,
    });
    return input.src;
  }

  const currentLongest = Math.max(
    currentDimensions.width,
    currentDimensions.height,
  );

  if (currentLongest >= targetLongestSide) {
    logUpscaledOutput({
      provider: input.provider,
      index: input.index,
      dimensions: currentDimensions,
      skipped: true,
      reason: "already-at-target",
    });
    logSavedOutput({
      provider: input.provider,
      index: input.index,
      dimensions: currentDimensions,
    });
    return input.src;
  }

  try {
    const upscaled = await upscaleImageBuffer(sourceBuffer, targetLongestSide);

    logUpscaledOutput({
      provider: input.provider,
      index: input.index,
      dimensions: upscaled.dimensions,
    });

    const upscaledSrc = bufferToPngDataUrl(upscaled.buffer);
    logSavedOutput({
      provider: input.provider,
      index: input.index,
      dimensions: upscaled.dimensions,
    });
    return upscaledSrc;
  } catch (error) {
    const message = ensureError(error).message;
    console.error("[generation] upscale failed", {
      provider: input.provider,
      index: input.index,
      message,
    });
    logUpscaledOutput({
      provider: input.provider,
      index: input.index,
      dimensions: currentDimensions,
      skipped: true,
      reason: message,
    });
    logSavedOutput({
      provider: input.provider,
      index: input.index,
      dimensions: currentDimensions,
    });
    return input.src;
  }
}
