"use client";

import type { CampaignProductImportMode } from "@/lib/campaignProductImportState";

export function CampaignImportProductsModal({
  open,
  mode,
  importing,
  onModeChange,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  mode: CampaignProductImportMode;
  importing: boolean;
  onModeChange: (mode: CampaignProductImportMode) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={importing ? undefined : onCancel}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal
        className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-elevated"
      >
        <div className="mb-5">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
            Existing products detected
          </h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-secondary">
            Choose how to import the new product URL.
          </p>
        </div>

        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface/50 px-4 py-3 transition-colors hover:bg-hover">
            <input
              type="radio"
              name="campaign-import-mode"
              checked={mode === "replace"}
              disabled={importing}
              onChange={() => onModeChange("replace")}
              className="mt-1"
            />
            <span>
              <span className="block text-[14px] font-semibold text-foreground">
                Replace products
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-muted">
                Clear current images, groups, and product memory, then import
                the new URL.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface/50 px-4 py-3 transition-colors hover:bg-hover">
            <input
              type="radio"
              name="campaign-import-mode"
              checked={mode === "add"}
              disabled={importing}
              onChange={() => onModeChange("add")}
              className="mt-1"
            />
            <span>
              <span className="block text-[14px] font-semibold text-foreground">
                Add to products
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-muted">
                Keep existing products and append the new import, then re-run
                grouping and collection detection.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={importing}
            className="rounded-xl border border-border px-4 py-2.5 text-[14px] font-semibold text-secondary transition-colors hover:bg-hover disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={importing}
            className="rounded-xl bg-accent px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {importing ? "Importing…" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
