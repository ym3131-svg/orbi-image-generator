export function dataUrlToBuffer(dataUrl: string): {
  buffer: Buffer;
  mimeType: string;
  extension: string;
} | null {
  const match = dataUrl.match(/^data:(image\/[^;]+);base64,(.+)$/);
  if (!match?.[1] || !match[2]) return null;

  const mimeType = match[1];
  const extension =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/webp"
        ? "webp"
        : mimeType === "image/gif"
          ? "gif"
          : "jpg";

  return {
    mimeType,
    extension,
    buffer: Buffer.from(match[2], "base64"),
  };
}
