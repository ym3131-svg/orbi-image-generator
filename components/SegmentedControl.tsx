"use client";

import type { ReactNode } from "react";

export const SEGMENTED_CONTROL_LABEL_CLASS =
  "mb-2.5 text-[14px] font-bold uppercase tracking-[0.08em] text-white/90";

export function segmentedPillClass(selected: boolean, disabled = false): string {
  const base =
    "inline-flex min-h-[44px] items-center justify-center rounded-lg border px-4 text-[14px] transition-all";

  if (disabled) {
    return `${base} cursor-not-allowed border-white/10 bg-white/[0.03] text-white/35 opacity-60`;
  }

  if (selected) {
    return `${base} border-white/35 bg-white/15 font-semibold text-white`;
  }

  return `${base} border-white/15 bg-white/5 font-medium text-white/65 hover:border-white/30`;
}

export function influencePillClass(selected: boolean, disabled = false): string {
  return toolPillClass(selected, disabled);
}

export function toolPillClass(selected: boolean, disabled = false): string {
  const base =
    "inline-flex h-12 items-center justify-center rounded-lg border px-6 text-[15px] font-semibold tabular-nums tracking-[-0.01em] transition-all";

  if (disabled) {
    return `${base} cursor-not-allowed border-white/10 bg-white/[0.03] text-white/35 opacity-60`;
  }

  if (selected) {
    return `${base} border-white/40 bg-white/[0.18] font-bold text-white shadow-[0_2px_12px_rgba(0,0,0,0.35)]`;
  }

  return `${base} border-white/15 bg-white/[0.06] text-white/75 hover:border-white/30 hover:text-white`;
}

export function SegmentedControlLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={`${SEGMENTED_CONTROL_LABEL_CLASS} ${className}`.trim()}>
      {children}
    </p>
  );
}

export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  formatOption = (option) => String(option),
  disabled = false,
  className = "",
  variant = "default",
}: {
  label?: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  formatOption?: (option: T) => string;
  disabled?: boolean;
  className?: string;
  variant?: "default" | "influence" | "tool";
}) {
  const pillClass =
    variant === "influence" || variant === "tool"
      ? toolPillClass
      : segmentedPillClass;

  return (
    <div className={className}>
      {label ? <SegmentedControlLabel>{label}</SegmentedControlLabel> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option;
          return (
            <button
              key={String(option)}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option)}
              className={pillClass(selected, disabled)}
            >
              {formatOption(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
