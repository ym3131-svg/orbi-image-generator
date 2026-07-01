"use client";

import type {
  CampaignType,
  CampaignTypeOverride,
} from "@/lib/campaignGeneration";
import type { ProductGroup } from "@/lib/productGroups";

const LABEL =
  "text-[13px] font-bold uppercase tracking-[0.14em] text-foreground/85";

function RadioOption({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[14px] transition-all ${
        selected
          ? "bg-white/14 font-semibold text-white ring-1 ring-white/30"
          : "font-medium text-secondary/75 hover:bg-white/5 hover:text-foreground"
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          selected ? "border-accent bg-accent" : "border-secondary/50"
        }`}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      {label}
    </button>
  );
}

export function DetectedProductsList({
  productGroups,
}: {
  productGroups: ProductGroup[];
}) {
  if (productGroups.length === 0) return null;

  return (
    <div className="rounded-xl border border-border/80 bg-surface/35 px-4 py-4">
      <p className={LABEL}>Detected Products</p>
      <ul className="mt-3 space-y-2">
        {productGroups.map((group) => (
          <li
            key={group.id}
            className="flex items-start gap-2 text-[15px] font-medium tracking-[-0.01em] text-foreground"
          >
            <span className="mt-0.5 text-emerald-400">✓</span>
            <span>{group.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CampaignTypeOverrideControl({
  detectedGroupCount,
  value,
  onChange,
}: {
  detectedGroupCount: number;
  value: CampaignTypeOverride;
  onChange: (value: CampaignTypeOverride) => void;
}) {
  if (detectedGroupCount === 0) return null;

  const isSingle = detectedGroupCount === 1;

  return (
    <div className="rounded-xl border border-border/80 bg-surface/35 px-4 py-4">
      <p className="text-[14px] text-secondary">
        Detected:{" "}
        <span className="font-semibold text-foreground">
          {detectedGroupCount} product{detectedGroupCount !== 1 ? "s" : ""}
        </span>
      </p>
      <p className="mt-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
        {isSingle ? "Treat as" : "Generate as"}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {isSingle ? (
          <>
            <RadioOption
              label="One Product"
              selected={
                value === "automatic" || value === "product-campaign"
              }
              onSelect={() => onChange("product-campaign")}
            />
            <RadioOption
              label="Multiple Products"
              selected={value === "collection-campaign"}
              onSelect={() => onChange("collection-campaign")}
            />
          </>
        ) : (
          <>
            <RadioOption
              label="Collection Campaign"
              selected={value === "automatic" || value === "collection-campaign"}
              onSelect={() => onChange("collection-campaign")}
            />
            <RadioOption
              label="Product Campaign"
              selected={value === "product-campaign"}
              onSelect={() => onChange("product-campaign")}
            />
          </>
        )}
      </div>
    </div>
  );
}

export function CollectionCampaignBanner({
  productGroups,
  outputsPerProduct,
  referenceCount,
}: {
  productGroups: ProductGroup[];
  outputsPerProduct: number;
  referenceCount: number;
}) {
  if (productGroups.length < 2) return null;

  const perProduct = outputsPerProduct === 1 ? "1 image" : `${outputsPerProduct} images`;

  return (
    <div className="rounded-xl border border-accent/30 bg-accent/10 px-5 py-5">
      <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
        Collection Campaign
      </p>
      <p className="mt-2 text-[15px] font-semibold text-foreground">
        {productGroups.length} products detected.
      </p>
      <p className="mt-3 text-[14px] font-medium text-secondary">
        ORBI will generate:
      </p>
      <ul className="mt-2 space-y-1.5 text-[14px] text-foreground">
        {productGroups.map((group) => (
          <li key={group.id}>
            • {perProduct} for {group.label}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        All images will use the supplied reference
        {referenceCount !== 1 ? "s" : ""}.
      </p>
    </div>
  );
}

export function isCollectionCampaignActive(
  campaignType: CampaignType,
  productGroups: ProductGroup[],
): boolean {
  return (
    campaignType === "collection-campaign" &&
    productGroups.length >= 2
  );
}
