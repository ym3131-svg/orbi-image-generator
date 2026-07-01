"use client";

import {
  extractionDiagnosticsSummary,
  type ProductAnalysisDiagnostics,
} from "@/lib/productAnalysisDiagnostics";

export function ExtractionDiagnosticsSummary({
  diagnostics,
  downloadedImageCount,
  compact = false,
}: {
  diagnostics?: ProductAnalysisDiagnostics["extraction"];
  downloadedImageCount?: number;
  compact?: boolean;
}) {
  const summary = extractionDiagnosticsSummary(
    diagnostics,
    downloadedImageCount,
  );

  if (!diagnostics) {
    return (
      <p className="text-[12px] text-muted">
        No extraction diagnostics — re-analyze the product URL to capture scrape
        details.
      </p>
    );
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-medium text-foreground">
        <span>Candidates Found: {summary.candidatesFound}</span>
        <span>Accepted Images: {summary.acceptedCount}</span>
        <span>Downloaded Images: {summary.downloadedCount}</span>
        <span>shopify-js accepted: {summary.shopifyJsAcceptedCount}</span>
      </div>

      <div>
        <p className="text-[12px] font-medium text-secondary">Sources</p>
        <ul className="mt-1 space-y-0.5 text-[12px] leading-relaxed text-muted">
          {summary.sourceLines.map((line) => (
            <li key={line}>• {line}</li>
          ))}
        </ul>
      </div>

      {diagnostics.shopifyJsProbe && (
        <div className="text-[12px] text-muted">
          <p>
            Shopify .js probe:{" "}
            {diagnostics.shopifyJsProbe.ok ? "success" : "failed"}
            {diagnostics.shopifyJsProbe.url
              ? ` · ${diagnostics.shopifyJsProbe.url}`
              : ""}
          </p>
          <p className="mt-1">
            images {diagnostics.shopifyJsProbe.imagesFound} · media{" "}
            {diagnostics.shopifyJsProbe.mediaFound} · featured{" "}
            {diagnostics.shopifyJsProbe.hasFeaturedImage ? "yes" : "no"}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-secondary">
        <span>Evaluated: {diagnostics.candidateCount}</span>
        <span>Rejected: {summary.rejectedCount}</span>
        <span>
          Pre-dedupe: {diagnostics.preDedupeCandidateCount}
        </span>
      </div>

      {summary.rejectionLines.length > 0 ? (
        <div>
          <p className="text-[12px] font-medium text-secondary">Rejected:</p>
          <ul className="mt-1 space-y-0.5 text-[12px] leading-relaxed text-muted">
            {summary.rejectionLines.map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-[12px] text-muted">No rejected candidates.</p>
      )}
    </div>
  );
}
