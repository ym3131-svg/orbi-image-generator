"use client";

import { useCallback, useEffect, useState } from "react";
import {
  geminiCapabilityHeadline,
  geminiCapabilitySummaryLines,
  type GeminiCapabilityReport,
  type GeminiCapabilityTestResult,
} from "@/lib/geminiCapabilityTypes";
import type { ModelChoice } from "@/lib/providers/types";
import type { ProviderSettings } from "@/lib/providerSettings";

function CapabilityLine({ line }: { line: string }) {
  const failed = line.startsWith("✗");

  return (
    <p
      className={`text-[13px] font-medium ${
        failed ? "text-red-300" : "text-emerald-300"
      }`}
    >
      {line}
    </p>
  );
}

function TestDetail({ test }: { test: GeminiCapabilityTestResult }) {
  return (
    <div className="rounded-lg border border-border/60 bg-surface/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] font-medium text-foreground">{test.label}</p>
        <span
          className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${
            test.success ? "text-emerald-300" : "text-red-300"
          }`}
        >
          {test.success ? "Pass" : "Fail"}
        </span>
      </div>
      <dl className="mt-2 space-y-1 text-[11px] text-muted">
        <div className="flex gap-2">
          <dt>Model:</dt>
          <dd className="text-foreground">{test.model}</dd>
        </div>
        <div className="flex gap-2">
          <dt>Status:</dt>
          <dd className="text-foreground">{test.status}</dd>
        </div>
        <div className="flex gap-2">
          <dt>Latency:</dt>
          <dd className="text-foreground">{test.latency}ms</dd>
        </div>
        {test.error && (
          <div>
            <dt className="mb-0.5">Error:</dt>
            <dd className="whitespace-pre-wrap break-words text-red-300/90">
              {test.error}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function GeminiCapabilityPanel({
  model,
  settings,
  developerModeEnabled = false,
}: {
  model: ModelChoice;
  settings: ProviderSettings;
  developerModeEnabled?: boolean;
}) {
  const [report, setReport] = useState<GeminiCapabilityReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const showGemini = model === "gemini" || model === "both";
  const geminiApiKey = settings.gemini.apiKey.trim();
  const geminiModelName = settings.gemini.modelName.trim();

  const runProbe = useCallback(() => {
    if (!developerModeEnabled || !showGemini || !geminiApiKey) {
      setReport(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch("/api/gemini-capabilities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: geminiApiKey,
        modelName: geminiModelName,
      }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as GeminiCapabilityReport & {
          error?: string;
        };
        if (!response.ok) {
          throw new Error(payload.error || "Gemini capability probe failed.");
        }
        return payload;
      })
      .then((nextReport) => {
        if (!cancelled) setReport(nextReport);
      })
      .catch((probeError) => {
        if (!cancelled) {
          setReport(null);
          setError(
            probeError instanceof Error
              ? probeError.message
              : "Gemini capability probe failed.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    developerModeEnabled,
    showGemini,
    geminiApiKey,
    geminiModelName,
  ]);

  useEffect(() => {
    const cleanup = runProbe();
    return cleanup;
  }, [runProbe]);

  if (!developerModeEnabled || !showGemini) {
    return null;
  }

  const summaryLines = report ? geminiCapabilitySummaryLines(report.tests) : [];
  const headline = report
    ? geminiCapabilityHeadline(report.tests)
    : loading
      ? "Testing…"
      : "Not tested";

  return (
    <div className="overflow-hidden rounded-xl border border-cyan-500/25 bg-cyan-500/5">
      <div className="flex items-start justify-between gap-3 border-b border-cyan-500/15 px-5 py-4">
        <div>
          <p className="text-[13px] font-semibold text-cyan-200">
            Gemini Capability
          </p>
          <p className="mt-1 text-[12px] text-muted">
            Tests the Gemini API directly — independent of ORBI prompts
          </p>
        </div>
        <button
          type="button"
          onClick={() => runProbe()}
          disabled={loading || !geminiApiKey}
          className="shrink-0 rounded-lg border border-cyan-500/20 px-3 py-1.5 text-[11px] font-medium text-cyan-100 transition-colors hover:bg-cyan-500/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Testing…" : "Re-run"}
        </button>
      </div>

      <div className="space-y-3 px-5 py-4">
        {!geminiApiKey && (
          <p className="text-[12px] text-muted">
            Add a Gemini API key in Provider Settings to run capability tests.
          </p>
        )}

        {error && (
          <p className="text-[12px] leading-relaxed text-red-300">{error}</p>
        )}

        {loading && !report && (
          <p className="text-[12px] text-muted">
            Running text, image, and reference-image tests…
          </p>
        )}

        {report && (
          <>
            <div>
              <p className="text-[12px] font-medium text-secondary">
                {headline}
              </p>
              <p className="mt-1 text-[11px] text-muted">Model: {report.model}</p>
            </div>

            <div className="space-y-1">
              {summaryLines.map((line) => (
                <CapabilityLine key={line} line={line} />
              ))}
            </div>

            <div className="overflow-hidden rounded-lg border border-border/60">
              <button
                type="button"
                onClick={() => setDetailsOpen((current) => !current)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface/40"
              >
                <span className="text-[12px] font-medium text-secondary">
                  Test details
                </span>
                <span className="text-[11px] text-muted">
                  {detailsOpen ? "Hide" : "Show"}
                </span>
              </button>
              {detailsOpen && (
                <div className="space-y-2 border-t border-border/60 p-3">
                  {report.tests.map((test) => (
                    <TestDetail key={test.id} test={test} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
