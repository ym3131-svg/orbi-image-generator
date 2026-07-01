"use client";

import { useEffect, useState } from "react";
import {
  applyGeminiProbeDiagnostics,
  applyProviderQuotaStatus,
  buildProviderHealthSnapshots,
  type ProviderHealthSnapshot,
} from "@/lib/providerHealth";
import type { GeminiProviderDiagnostics } from "@/lib/geminiProviderDiagnostics";
import {
  diagnosticStatusEmoji,
  diagnosticStatusLabel,
  type DiagnosticStatus,
} from "@/lib/productDiagnostics";
import type { ModelChoice } from "@/lib/providers/types";
import type { ProviderName, ProviderSettings } from "@/lib/providerSettings";
import type { ParsedProviderError } from "@/lib/providerErrors";
import { geminiQuotaUserParagraphs } from "@/lib/geminiProviderDiagnostics";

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

function ProviderBlock({ snapshot }: { snapshot: ProviderHealthSnapshot }) {
  return (
    <div className="rounded-lg border border-border bg-surface/60 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">
          {snapshot.label}
        </p>
        <StatusBadge status={snapshot.status} />
      </div>
      <ul className="space-y-1.5">
        {snapshot.checks.map((check) => (
          <li
            key={`${snapshot.provider}-${check.label}`}
            className="flex items-start justify-between gap-3 text-[12px]"
          >
            <div className="min-w-0">
              <span className="text-muted">{check.label}</span>
              <p className="break-words text-foreground">{check.value}</p>
            </div>
            <span className="shrink-0 pt-0.5" title={diagnosticStatusLabel(check.status)}>
              {diagnosticStatusEmoji(check.status)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] font-medium text-foreground">
        {snapshot.summaryLabel}
      </p>
      {snapshot.quotaActions && snapshot.quotaActions.length > 0 && (
        <ul className="mt-2 space-y-1 text-[12px] text-muted">
          {snapshot.quotaActions.map((action) => (
            <li key={`${snapshot.provider}-${action}`}>• {action}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function resolveGeminiRawResponse(
  quotaError: ParsedProviderError | undefined,
  probeDiagnostics: GeminiProviderDiagnostics | null,
): string | null {
  return (
    quotaError?.geminiDiagnostics?.rawResponse ??
    quotaError?.rawMessage ??
    probeDiagnostics?.rawResponse ??
    null
  );
}

export function ProviderHealthPanel({
  model,
  settings,
  openAiEnvConfigured,
  quotaByProvider = {},
  developerModeEnabled = false,
}: {
  model: ModelChoice;
  settings: ProviderSettings;
  openAiEnvConfigured: boolean;
  quotaByProvider?: Partial<Record<ProviderName, ParsedProviderError>>;
  developerModeEnabled?: boolean;
}) {
  const [geminiProbeDiagnostics, setGeminiProbeDiagnostics] =
    useState<GeminiProviderDiagnostics | null>(null);
  const [geminiProbeLoading, setGeminiProbeLoading] = useState(false);

  const showGemini = model === "gemini" || model === "both";
  const geminiApiKey = settings.gemini.apiKey.trim();
  const geminiModelName = settings.gemini.modelName.trim();

  useEffect(() => {
    if (!developerModeEnabled || !showGemini || !geminiApiKey) {
      setGeminiProbeDiagnostics(null);
      setGeminiProbeLoading(false);
      return;
    }

    let cancelled = false;
    setGeminiProbeLoading(true);

    fetch("/api/gemini-diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: geminiApiKey,
        modelName: geminiModelName,
      }),
    })
      .then((response) => response.json())
      .then((payload: { diagnostics?: GeminiProviderDiagnostics; error?: string }) => {
        if (cancelled) return;
        setGeminiProbeDiagnostics(payload.diagnostics ?? null);
      })
      .catch(() => {
        if (!cancelled) setGeminiProbeDiagnostics(null);
      })
      .finally(() => {
        if (!cancelled) setGeminiProbeLoading(false);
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

  const snapshots = applyGeminiProbeDiagnostics(
    applyProviderQuotaStatus(
      buildProviderHealthSnapshots({
        model,
        settings,
        openAiEnvConfigured,
      }),
      quotaByProvider,
    ),
    quotaByProvider.gemini ? null : geminiProbeDiagnostics,
  );

  return (
    <div className="overflow-hidden rounded-xl border border-violet-500/25 bg-violet-500/5">
      <div className="border-b border-violet-500/15 px-5 py-4">
        <p className="text-[13px] font-semibold text-violet-200">
          Provider Status
        </p>
        <p className="mt-1 text-[12px] text-muted">
          Developer view — image provider readiness before generation
        </p>
      </div>
      <div className="space-y-3 px-5 py-4">
        {snapshots.map((snapshot) => {
          const quotaError = quotaByProvider[snapshot.provider];
          const rawResponse =
            snapshot.provider === "gemini"
              ? resolveGeminiRawResponse(quotaError, geminiProbeDiagnostics)
              : quotaError?.rawMessage ?? null;

          return (
            <div key={snapshot.provider}>
              <ProviderBlock snapshot={snapshot} />
              {snapshot.provider === "gemini" &&
                developerModeEnabled &&
                geminiProbeLoading && (
                  <p className="mt-2 text-[11px] text-muted">
                    Running Gemini diagnostics…
                  </p>
                )}
              {developerModeEnabled && rawResponse && (
                <details className="mt-2 rounded-lg border border-border/60 bg-surface/40 px-3 py-2">
                  <summary className="cursor-pointer text-[11px] font-medium text-muted">
                    Raw Google response
                  </summary>
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-muted">
                    {rawResponse}
                  </pre>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProviderReadinessNotice({
  message,
  onOpenSettings,
  actions = [],
}: {
  message: string;
  onOpenSettings: () => void;
  actions?: string[];
}) {
  return (
    <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-4 text-center">
      <p className="text-[13px] font-medium text-red-200">{message}</p>
      {actions.length > 0 && (
        <ul className="mt-3 space-y-1 text-[12px] text-red-200/90">
          {actions.map((action) => (
            <li key={action}>• {action}</li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[12px] text-red-200/80">
        Go to{" "}
        <button
          type="button"
          onClick={onOpenSettings}
          className="font-semibold underline underline-offset-2"
        >
          Settings → Provider Settings
        </button>
      </p>
    </div>
  );
}

export function ProviderQuotaNotice({
  parsed,
  developerModeEnabled = false,
}: {
  parsed: ParsedProviderError;
  developerModeEnabled?: boolean;
}) {
  const rawResponse =
    parsed.geminiDiagnostics?.rawResponse ?? parsed.rawMessage;

  const messageParagraphs =
    parsed.provider === "gemini" && parsed.kind === "quota_exhausted"
      ? geminiQuotaUserParagraphs()
      : parsed.userMessage
          .split(/\n{2,}/)
          .map((paragraph) => paragraph.trim())
          .filter(Boolean);

  return (
    <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-4">
      <div className="space-y-2">
        {messageParagraphs.map((paragraph, index) => (
          <p
            key={paragraph}
            className={`text-[13px] leading-relaxed text-red-200 ${
              index === 0 ? "font-medium" : ""
            }`}
          >
            {paragraph}
          </p>
        ))}
      </div>
      {parsed.provider === "gemini" && parsed.geminiDiagnostics && (
        <dl className="mt-3 space-y-1 text-[12px] text-red-200/90">
          <div className="flex gap-2">
            <dt className="text-red-200/70">Model:</dt>
            <dd>{parsed.geminiDiagnostics.modelName}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-red-200/70">Status:</dt>
            <dd>{parsed.galleryStatus}</dd>
          </div>
        </dl>
      )}
      {parsed.actions.length > 0 && (
        <ul className="mt-3 space-y-1 text-[12px] text-red-200/90">
          {parsed.actions.map((action) => (
            <li key={action}>• {action}</li>
          ))}
        </ul>
      )}
      {developerModeEnabled && (
        <details className="mt-3 rounded-lg border border-red-500/20 bg-black/10 px-3 py-2 text-left">
          <summary className="cursor-pointer text-[11px] font-medium text-red-200/80">
            Raw Google response
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-red-200/70">
            {rawResponse}
          </pre>
        </details>
      )}
    </div>
  );
}
