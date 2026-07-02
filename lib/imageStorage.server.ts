import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Storage abstraction for images that the app persists at runtime
 * (scraped product images, uploads, brand references, exact-product cutouts).
 *
 * All call sites address images by their public URL path (e.g.
 * "/products/slug/image-1.jpg"), so a remote adapter (blob storage, S3, …)
 * can be introduced here without touching callers. The local adapter writes
 * into public/, which requires a writable filesystem — fine for local and
 * Node-server deployments, not for serverless hosts.
 */
export type ImageStorage = {
  /**
   * Persists an image under a public folder (e.g. "products/my-slug") and
   * returns its public URL path.
   */
  save(publicFolder: string, filename: string, buffer: Buffer): Promise<string>;
  /** Reads an image by its public URL path; null when missing. */
  read(publicPath: string): Promise<Buffer | null>;
};

function createLocalPublicImageStorage(baseDir: string): ImageStorage {
  return {
    async save(publicFolder, filename, buffer) {
      const segments = publicFolder.split("/").filter(Boolean);
      const folder = path.join(baseDir, "public", ...segments);
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, filename), buffer);
      return `/${segments.join("/")}/${filename}`;
    },

    async read(publicPath) {
      try {
        return await readFile(
          path.join(baseDir, "public", publicPath.replace(/^\//, "")),
        );
      } catch {
        return null;
      }
    },
  };
}

const defaultStorage = createLocalPublicImageStorage(process.cwd());

export function getImageStorage(baseDir?: string): ImageStorage {
  if (baseDir && baseDir !== process.cwd()) {
    return createLocalPublicImageStorage(baseDir);
  }
  return defaultStorage;
}

export function imageExtensionFromContentType(
  contentType: string | null,
  url: string,
): string {
  if (contentType?.includes("png")) return "png";
  if (contentType?.includes("webp")) return "webp";
  if (contentType?.includes("gif")) return "gif";
  if (contentType?.includes("jpeg") || contentType?.includes("jpg")) {
    return "jpg";
  }

  const lower = url.toLowerCase();
  if (lower.includes(".png")) return "png";
  if (lower.includes(".webp")) return "webp";
  if (lower.includes(".gif")) return "gif";
  return "jpg";
}

export function mimeTypeFromExtension(extension: string): string {
  switch (extension.toLowerCase()) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    default:
      return "image/jpeg";
  }
}
