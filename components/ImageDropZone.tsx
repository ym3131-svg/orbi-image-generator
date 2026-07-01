"use client";

import { useCallback, useId, useRef, useState } from "react";

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

type DropZoneAccent = "blue" | "purple";
type DropZoneIcon = "camera" | "upload";

const ACCENT_STYLES: Record<
  DropZoneAccent,
  {
    icon: string;
    hoverBorder: string;
    dragBorder: string;
    dragGlow: string;
    chipBorder: string;
    chipText: string;
    loadingText: string;
  }
> = {
  blue: {
    icon: "text-blue-400/80",
    hoverBorder: "hover:border-blue-400/70 hover:bg-blue-500/[0.08]",
    dragBorder: "border-solid border-blue-400",
    dragGlow:
      "shadow-[0_0_0_4px_rgba(59,130,246,0.12),0_0_32px_rgba(59,130,246,0.22)]",
    chipBorder: "border-white/10 bg-white/[0.04]",
    chipText: "text-white/55",
    loadingText: "text-blue-300",
  },
  purple: {
    icon: "text-violet-400/80",
    hoverBorder: "hover:border-violet-400/70 hover:bg-violet-500/[0.08]",
    dragBorder: "border-solid border-violet-400",
    dragGlow:
      "shadow-[0_0_0_4px_rgba(139,92,246,0.12),0_0_32px_rgba(139,92,246,0.22)]",
    chipBorder: "border-white/10 bg-white/[0.04]",
    chipText: "text-white/55",
    loadingText: "text-violet-300",
  },
};

function isImageFile(file: File): boolean {
  if (IMAGE_TYPES.has(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

async function collectFilesFromEntry(
  entry: FileSystemEntry,
): Promise<File[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    const file = await new Promise<File | null>((resolve) => {
      fileEntry.file(resolve, () => resolve(null));
    });
    return file && isImageFile(file) ? [file] : [];
  }

  if (!entry.isDirectory) return [];

  const directory = entry as FileSystemDirectoryEntry;
  const reader = directory.createReader();
  const collected: File[] = [];

  const readBatch = (): Promise<FileSystemEntry[]> =>
    new Promise((resolve) => {
      reader.readEntries(resolve, () => resolve([]));
    });

  let entries = await readBatch();
  while (entries.length > 0) {
    for (const child of entries) {
      collected.push(...(await collectFilesFromEntry(child)));
    }
    entries = await readBatch();
  }

  return collected;
}

async function extractDroppedFiles(
  dataTransfer: DataTransfer,
): Promise<File[]> {
  const fromList = Array.from(dataTransfer.files).filter(isImageFile);
  if (fromList.length > 0) return fromList;

  const items = Array.from(dataTransfer.items ?? []);
  const collected: File[] = [];

  for (const item of items) {
    const entry = item.webkitGetAsEntry?.();
    if (!entry) continue;
    collected.push(...(await collectFilesFromEntry(entry)));
  }

  return collected.filter(isImageFile);
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
    >
      <path
        d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="13"
        r="3"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function UploadIcon({ className }: { className?: string }) {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
    >
      <path
        d="M12 3v12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m17 8-5-5-5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ImageDropZone({
  title,
  subtitle,
  accept,
  maxFiles,
  accent = "blue",
  icon = "camera",
  helperChips,
  disabled = false,
  loading = false,
  onFiles,
  children,
}: {
  title: string;
  subtitle: string;
  accept?: string;
  maxFiles: number;
  accent?: DropZoneAccent;
  icon?: DropZoneIcon;
  helperChips?: string[];
  disabled?: boolean;
  loading?: boolean;
  onFiles: (files: File[]) => void | Promise<void>;
  children?: React.ReactNode;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const styles = ACCENT_STYLES[accent];

  const handleFiles = useCallback(
    async (files: File[]) => {
      setError(null);
      if (files.length === 0) {
        setError("Drop JPG, PNG, or WebP images.");
        return;
      }
      if (files.length > maxFiles) {
        setError(`Maximum ${maxFiles} images.`);
        onFiles(files.slice(0, maxFiles));
        return;
      }
      await onFiles(files);
    },
    [maxFiles, onFiles],
  );

  const zoneClassName = [
    "flex min-h-[240px] flex-col items-center justify-center rounded-xl border-2 px-6 py-8 text-center transition-all duration-200",
    dragging
      ? `${styles.dragBorder} ${styles.dragGlow} bg-[rgba(255,255,255,0.05)]`
      : `border-dashed border-white/50 bg-[rgba(255,255,255,0.03)] ${styles.hoverBorder}`,
    disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
  ].join(" ");

  return (
    <div className="space-y-4">
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          if (event.currentTarget === event.target) setDragging(false);
        }}
        onDrop={async (event) => {
          event.preventDefault();
          setDragging(false);
          if (disabled || loading) return;
          const files = await extractDroppedFiles(event.dataTransfer);
          await handleFiles(files);
        }}
        className={zoneClassName}
        onClick={() => {
          if (!disabled && !loading) inputRef.current?.click();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!disabled && !loading) inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple
          className="hidden"
          disabled={disabled || loading}
          onChange={async (event) => {
            const files = Array.from(event.target.files ?? []).filter(isImageFile);
            event.target.value = "";
            await handleFiles(files);
          }}
        />

        <div className="mb-4">
          {icon === "upload" ? (
            <UploadIcon className={styles.icon} />
          ) : (
            <CameraIcon className={styles.icon} />
          )}
        </div>

        <h3 className="text-[28px] font-bold tracking-[-0.02em] text-foreground">
          {title}
        </h3>
        <p className="mt-2 max-w-md text-[16px] leading-relaxed text-white/75">
          {subtitle}
        </p>

        {helperChips && helperChips.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {helperChips.map((chip) => (
              <span
                key={chip}
                className={`rounded-full border px-3 py-1 text-[12px] font-medium tracking-[0.02em] ${styles.chipBorder} ${styles.chipText}`}
              >
                {chip}
              </span>
            ))}
          </div>
        )}

        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">
          Drop files here · click to browse
        </p>
        <p className="mt-2 text-[13px] text-white/35">
          Up to {maxFiles} images · JPG, PNG, WebP
        </p>

        {loading && (
          <p className={`mt-4 text-[13px] font-medium ${styles.loadingText}`}>
            Uploading and analyzing…
          </p>
        )}
      </div>

      {error && (
        <p className="text-[13px] leading-relaxed text-red-300">{error}</p>
      )}

      {children}
    </div>
  );
}

export function ImageThumbnailGrid({
  images,
  onRemove,
}: {
  images: Array<{ id: string; src: string; label?: string }>;
  onRemove?: (id: string) => void;
}) {
  if (images.length === 0) return null;

  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6">
      {images.map((image) => (
        <div
          key={image.id}
          className="group relative overflow-hidden rounded-lg border border-border bg-surface"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.src}
            alt={image.label ?? "Uploaded image"}
            className="aspect-square w-full object-cover"
          />
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(image.id)}
              className="absolute right-1 top-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100"
            >
              Remove
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
