"use client";

import {
  CampaignTypeOverrideControl,
  DetectedProductsList,
} from "@/components/CampaignCollectionUI";
import { CampaignImportProductsModal } from "@/components/CampaignImportProductsModal";
import { ImageDropZone, ImageThumbnailGrid } from "@/components/ImageDropZone";
import {
  CAMPAIGN_IMAGE_ACCEPT,
  analyzeUploadedProductGroups,
  uploadCampaignImages,
} from "@/lib/campaignImageUpload";
import {
  MAX_CAMPAIGN_PRODUCT_IMAGES,
  type CampaignTypeOverride,
  type ProductDetectionMode,
} from "@/lib/campaignGeneration";
import {
  buildImportedProductImages,
  hasExistingCampaignProducts,
  mergeImportedProductUrls,
  type CampaignProductImportMode,
} from "@/lib/campaignProductImportState";
import type { ProductGroup } from "@/lib/productGroups";
import type { ProductImage } from "@/lib/productMemory";
import { importProductFromUrl } from "@/lib/productUrlImport";
import { finalizeProductImages } from "@/lib/productImageAssets";
import { useCallback, useState } from "react";

function productImageDisplaySrc(image: ProductImage): string {
  return image.localPath ?? image.url;
}

export function CampaignProductsSection({
  sessionId,
  productImages,
  productGroups,
  productUrl,
  importedProductUrls,
  productDetection,
  campaignTypeOverride,
  openAiApiKey,
  geminiApiKey,
  onProductImagesChange,
  onProductGroupsChange,
  onImportedProductUrlsChange,
  onCampaignTypeOverrideChange,
  onProductUrlChange,
  onClearProducts,
}: {
  sessionId: string;
  productImages: ProductImage[];
  productGroups: ProductGroup[];
  productUrl: string;
  importedProductUrls: string[];
  productDetection: ProductDetectionMode;
  campaignTypeOverride: CampaignTypeOverride;
  openAiApiKey?: string;
  geminiApiKey?: string;
  onProductImagesChange: (images: ProductImage[]) => void;
  onProductGroupsChange: (groups: ProductGroup[]) => void;
  onImportedProductUrlsChange: (urls: string[]) => void;
  onCampaignTypeOverrideChange: (value: CampaignTypeOverride) => void;
  onProductUrlChange: (url: string) => void;
  onClearProducts: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detectionError, setDetectionError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] =
    useState<CampaignProductImportMode>("replace");
  const [pendingImportUrl, setPendingImportUrl] = useState<string | null>(null);

  const detectGroups = useCallback(
    async (images: ProductImage[], url?: string) => {
      try {
        const result = await analyzeUploadedProductGroups({
          images,
          apiKey: openAiApiKey,
          geminiApiKey,
          productUrl: url,
          productDetection,
        });
        onProductGroupsChange(result.groups);
        onCampaignTypeOverrideChange("automatic");
        if (result.detectionStatus === "failed") {
          setDetectionError(
            result.detectionMessage ??
              "Automatic product detection failed.",
          );
        } else {
          setDetectionError(null);
        }
      } catch (groupError) {
        const message =
          groupError instanceof Error
            ? groupError.message
            : "Automatic product detection failed.";
        console.log("[product-detection] error", {
          stage: "client-request",
          message,
        });
        onProductGroupsChange([]);
        onCampaignTypeOverrideChange("automatic");
        setDetectionError(message);
      }
    },
    [
      onCampaignTypeOverrideChange,
      onProductGroupsChange,
      openAiApiKey,
      geminiApiKey,
      productDetection,
    ],
  );

  const resetImportMessages = useCallback(() => {
    setError(null);
    setImportNotice(null);
    setDetectionError(null);
  }, []);

  const handleClearProducts = useCallback(() => {
    onClearProducts();
    resetImportMessages();
    console.log("[import] products cleared");
  }, [onClearProducts, resetImportMessages]);

  const executeImport = useCallback(
    async (mode: CampaignProductImportMode, url: string) => {
      setImporting(true);
      resetImportMessages();

      try {
        if (mode === "replace") {
          console.log("[import] replacing products");
          onClearProducts();
        } else {
          console.log("[import] adding to products");
        }

        const result = await importProductFromUrl(url, openAiApiKey);
        const imported = finalizeProductImages(result.productImages);
        const existingImages = mode === "replace" ? [] : productImages;
        const next = finalizeProductImages(
          buildImportedProductImages({
            mode,
            existingImages,
            importedImages: imported,
            maxImages: MAX_CAMPAIGN_PRODUCT_IMAGES,
          }),
        );

        onProductImagesChange(next);
        onImportedProductUrlsChange(
          mergeImportedProductUrls(
            mode === "replace" ? [] : importedProductUrls,
            url,
            mode,
          ),
        );
        await detectGroups(next, url);

        if (result.analysisWarning) {
          setImportNotice(result.analysisWarning);
        }
      } catch (importError) {
        setError(
          importError instanceof Error
            ? importError.message
            : "Product URL import failed.",
        );
      } finally {
        setImporting(false);
        setImportModalOpen(false);
        setPendingImportUrl(null);
      }
    },
    [
      detectGroups,
      importedProductUrls,
      onClearProducts,
      onImportedProductUrlsChange,
      onProductImagesChange,
      openAiApiKey,
      productImages,
      resetImportMessages,
    ],
  );

  const handleUpload = useCallback(
    async (files: File[]) => {
      setUploading(true);
      resetImportMessages();
      try {
        const remaining = MAX_CAMPAIGN_PRODUCT_IMAGES - productImages.length;
        const batch = files.slice(0, remaining);
        const uploaded = await uploadCampaignImages(batch, {
          kind: "products",
          sessionId,
          existingCount: productImages.length,
        });
        const next = finalizeProductImages([
          ...productImages,
          ...(uploaded.productImages ?? []),
        ]);
        onProductImagesChange(next);
        await detectGroups(next, productUrl);
      } catch (uploadError) {
        setError(
          uploadError instanceof Error
            ? uploadError.message
            : "Product upload failed.",
        );
      } finally {
        setUploading(false);
      }
    },
    [
      detectGroups,
      onProductImagesChange,
      productImages,
      productUrl,
      resetImportMessages,
      sessionId,
    ],
  );

  function importFromUrl() {
    if (!productUrl.trim()) {
      setError("Enter a product URL to import.");
      return;
    }

    const url = productUrl.trim();
    resetImportMessages();

    if (
      hasExistingCampaignProducts({
        productImages,
        productGroups,
        importedProductUrls,
      })
    ) {
      setPendingImportUrl(url);
      setImportMode("replace");
      setImportModalOpen(true);
      return;
    }

    void executeImport("replace", url);
  }

  return (
    <div className="space-y-6">
      <ImageDropZone
        title="Products"
        subtitle="What products are we photographing?"
        accent="blue"
        icon="camera"
        helperChips={["Front", "Angle", "Detail", "Lifestyle"]}
        accept={CAMPAIGN_IMAGE_ACCEPT}
        maxFiles={MAX_CAMPAIGN_PRODUCT_IMAGES}
        loading={uploading}
        disabled={productImages.length >= MAX_CAMPAIGN_PRODUCT_IMAGES}
        onFiles={handleUpload}
      >
        {productImages.length > 0 && (
          <div className="space-y-3 text-left">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] text-secondary">
                {productImages.length} image
                {productImages.length !== 1 ? "s" : ""}
                {importedProductUrls.length > 0 && (
                  <span className="text-muted">
                    {" "}
                    · {importedProductUrls.length} imported URL
                    {importedProductUrls.length !== 1 ? "s" : ""}
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={handleClearProducts}
                disabled={importing || uploading}
                className="rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-secondary transition-colors hover:bg-hover disabled:opacity-50"
              >
                Clear Products
              </button>
            </div>
            <ImageThumbnailGrid
              images={productImages.map((image) => ({
                id: image.id,
                src: productImageDisplaySrc(image),
              }))}
              onRemove={(id) => {
                const next = productImages.filter((image) => image.id !== id);
                onProductImagesChange(next);
                if (next.length === 0) {
                  onClearProducts();
                  resetImportMessages();
                  return;
                }
                void detectGroups(next, productUrl);
              }}
            />
          </div>
        )}
      </ImageDropZone>

      {detectionError && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[14px] leading-relaxed text-red-200">
          {detectionError}
        </p>
      )}

      <DetectedProductsList productGroups={productGroups} />

      {productGroups.length > 0 && (
        <CampaignTypeOverrideControl
          detectedGroupCount={productGroups.length}
          value={campaignTypeOverride}
          onChange={onCampaignTypeOverrideChange}
        />
      )}

      <div className="rounded-xl border border-border/90 bg-surface/45 px-5 py-5 shadow-soft">
        <label className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
          🌐 Import From Website
        </label>
        <p className="mt-1.5 text-[14px] leading-relaxed text-secondary">
          Paste a product page URL to automatically import product images.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="url"
            value={productUrl}
            onChange={(event) => onProductUrlChange(event.target.value)}
            placeholder="https://brand.com/products/item"
            className="min-w-0 flex-1 rounded-xl border border-secondary/50 bg-input/90 px-4 text-[16px] leading-none text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 h-[56px]"
          />
          <button
            type="button"
            onClick={importFromUrl}
            disabled={importing || !productUrl.trim()}
            className="inline-flex h-[56px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white shadow-soft transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden
            >
              <path
                d="M6.5 9.5 9.5 6.5M7.2 5.8l3-3a1.4 1.4 0 0 1 2 2l-3 3M8.8 10.2l-3 3a1.4 1.4 0 0 1-2-2l3-3"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {importing ? "Importing…" : "Import"}
          </button>
        </div>
      </div>

      {importNotice && (
        <p className="whitespace-pre-line text-[13px] leading-relaxed text-amber-200">
          {importNotice}
        </p>
      )}

      {error && (
        <p className="text-[13px] leading-relaxed text-red-300">{error}</p>
      )}

      <CampaignImportProductsModal
        open={importModalOpen}
        mode={importMode}
        importing={importing}
        onModeChange={setImportMode}
        onConfirm={() => {
          if (!pendingImportUrl) return;
          void executeImport(importMode, pendingImportUrl);
        }}
        onCancel={() => {
          if (importing) return;
          setImportModalOpen(false);
          setPendingImportUrl(null);
        }}
      />
    </div>
  );
}
