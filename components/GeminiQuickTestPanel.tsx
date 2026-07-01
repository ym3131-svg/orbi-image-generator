"use client";

import { useCallback, useState } from "react";
import {
  GEMINI_QUICK_TEST_PROMPT,
  type GeminiQuickTestResult,
} from "@/lib/geminiQuickTest";
import { maskGeminiEndpointApiKey } from "@/lib/providers/geminiModels";
import type { ProviderSettings } from "@/lib/providerSettings";

export function GeminiQuickTestPanel({
  settings,
  developerModeEnabled = false,
}: {
  settings: ProviderSettings;
  developerModeEnabled?: boolean;
}) {
  const [result, setResult] = useState<GeminiQuickTestResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const geminiApiKey = settings.gemini.apiKey.trim();
  const geminiModelName = settings.gemini.modelName.trim();

  const runQuickTest = useCallback(async () => {
    if (!geminiApiKey) {
      setError("Add a Gemini API key in Provider Settings.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/gemini-quick-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: geminiApiKey,
          modelName: geminiModelName,
        }),
      });

      const payload = (await response.json()) as GeminiQuickTestResult & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Gemini quick test failed.");
      }

      setResult(payload);
    } catch (testError) {
      setResult(null);
      setError(
        testError instanceof Error
          ? testError.message
          : "Gemini quick test failed.",
      );
    } finally {
      setLoading(false);
    }
  }, [geminiApiKey, geminiModelName]);

  if (!developerModeEnabled) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-cyan-500/25 bg-cyan-500/5">
      <div className="flex items-start justify-between gap-3 border-b border-cyan-500/15 px-5 py-4">
        <div>
          <p className="text-[13px] font-semibold text-cyan-200">
            Gemini Quick Test
          </p>
          <p className="mt-1 text-[12px] text-muted">
            One image, no references — isolates Gemini API health from ORBI
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runQuickTest()}
          disabled={loading || !geminiApiKey}
          className="shrink-0 rounded-lg bg-cyan-500 px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Testing…" : "Run Quick Test"}
        </button>
      </div>

      <div className="space-y-3 px-5 py-4 text-[12px]">
        <dl className="space-y-1 text-[11px] text-muted">
          <div className="flex gap-2">
            <dt>Provider:</dt>
            <dd className="text-foreground">Gemini</dd>
          </div>
          <div className="flex gap-2">
            <dt>Model:</dt>
            <dd className="text-foreground">{geminiModelName || "Not selected"}</dd>
          </div>
          <div>
            <dt>Prompt:</dt>
            <dd className="mt-0.5 text-foreground">
              &ldquo;{GEMINI_QUICK_TEST_PROMPT}&rdquo;
            </dd>
          </div>
        </dl>

        {!geminiApiKey && (
          <p className="text-[12px] text-muted">
            Add a Gemini API key in Provider Settings to run the quick test.
          </p>
        )}

        {error && (
          <p className="text-[12px] leading-relaxed text-red-300">{error}</p>
        )}

        {loading && (
          <p className="text-[12px] text-muted">Generating one test image…</p>
        )}

        {result && (
          <>
            <p
              className={`text-[13px] font-semibold ${
                result.success ? "text-emerald-300" : "text-red-300"
              }`}
            >
              {result.success ? "✓ Success" : "✗ Failed"}
            </p>

            <dl className="space-y-2">
              <div>
                <dt className="text-muted">Model</dt>
                <dd className="break-all font-medium text-foreground">
                  {result.model}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Endpoint</dt>
                <dd className="break-all font-mono text-[11px] leading-relaxed text-foreground">
                  {maskGeminiEndpointApiKey(result.endpoint)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Latency</dt>
                <dd className="font-medium text-foreground">
                  {result.latencyMs}ms
                </dd>
              </div>
              {result.rawGoogleError && (
                <div>
                  <dt className="text-muted">Raw Google error</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words rounded-lg border border-red-500/20 bg-red-500/5 p-2.5 font-mono text-[11px] leading-relaxed text-red-300/90">
                    {result.rawGoogleError}
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}
      </div>
    </div>
  );
}
