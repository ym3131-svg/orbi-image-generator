"use client";

import { ExtractionDiagnosticsSummary } from "@/components/ExtractionDiagnosticsSummary";
import {
  buildProductDiagnosticsReport,
  diagnosticStatusEmoji,
  diagnosticStatusLabel,
  type DiagnosticSection,
  type DiagnosticStatus,
  type ProductDiagnosticsInput,
} from "@/lib/productDiagnostics";

function StatusBadge({ status }: { status: DiagnosticStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
        status === "pass"
          ? "bg-emerald-500/10 text-emerald-300"
          : status === "warning"
            ? "bg-amber-500/10 text-amber-300"
            : "bg-red-500/10 text-red-400"
      }`}
    >
      {diagnosticStatusEmoji(status)} {diagnosticStatusLabel(status)}
    </span>
  );
}

function DiagnosticSectionBlock({ section }: { section: DiagnosticSection }) {
  return (
    <div className="rounded-lg border border-border bg-surface/60 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">
          {section.title}
        </p>
        <StatusBadge status={section.status} />
      </div>
      <ul className="space-y-1.5">
        {section.checks.map((check) => (
          <li
            key={`${section.id}-${check.label}`}
            className="flex items-start justify-between gap-3 text-[12px]"
          >
            <div className="min-w-0">
              <span className="text-muted">{check.label}</span>
              <p className="break-words text-foreground">{check.value}</p>
              {check.hint && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                  {check.hint}
                </p>
              )}
            </div>
            <span className="shrink-0 pt-0.5" title={diagnosticStatusLabel(check.status)}>
              {diagnosticStatusEmoji(check.status)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductDiagnosticsPanel({
  input,
}: {
  input: ProductDiagnosticsInput;
}) {
  const report = buildProductDiagnosticsReport(input);

  return (
    <div className="overflow-hidden rounded-xl border border-violet-500/25 bg-violet-500/5">
      <div className="border-b border-violet-500/15 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-violet-200">
              Product Diagnostics
            </p>
            <p className="mt-1 text-[12px] text-muted">
              Developer view — why Exact Product may be failing
            </p>
          </div>
          <StatusBadge status={report.overallStatus} />
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-secondary">
          {report.summary}
        </p>
        {report.exactProductBlockers.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2.5 text-[12px] leading-relaxed text-red-300">
            {report.exactProductBlockers.map((blocker) => (
              <li key={blocker}>• {blocker}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2">
        {report.sections.map((section) => (
          <div key={section.id} className="space-y-3">
            <DiagnosticSectionBlock section={section} />
            {section.id === "scrape" && input.analysisDiagnostics?.extraction && (
              <div className="rounded-lg border border-border bg-surface/60 px-4 py-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">
                  Extraction
                </p>
                <ExtractionDiagnosticsSummary
                  diagnostics={input.analysisDiagnostics.extraction}
                  downloadedImageCount={
                    input.analysisDiagnostics.downloadedImageCount
                  }
                  compact
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
