"use client";

import {
  ProviderSettingsForm,
  createEmptyProviderSettingsDraft,
} from "@/components/ProviderSettingsForm";
import {
  loadProviderSettings,
  saveProviderSettings,
  type ProviderSettings,
} from "@/lib/providerSettings";
import Link from "next/link";
import { useEffect, useState } from "react";

function OrbiMark({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex h-8 w-8 items-center justify-center rounded-lg bg-accent shadow-soft ${className}`}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
        <circle cx="8" cy="8" r="5.5" stroke="white" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="2" fill="white" />
      </svg>
    </div>
  );
}

export default function ProviderSettingsPage() {
  const [settings, setSettings] = useState<ProviderSettings>(
    createEmptyProviderSettingsDraft(),
  );
  const [openAiEnvConfigured, setOpenAiEnvConfigured] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSettings(loadProviderSettings());
    fetch("/api/provider-status")
      .then((response) => response.json())
      .then((payload: { openAiEnvConfigured?: boolean }) => {
        setOpenAiEnvConfigured(Boolean(payload.openAiEnvConfigured));
      })
      .catch(() => setOpenAiEnvConfigured(false));
  }, []);

  function handleSave() {
    saveProviderSettings(settings);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="min-h-full bg-background">
      <header className="sticky top-0 z-40 border-b border-header-border bg-[rgba(5,5,5,0.9)] backdrop-blur-[20px]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <OrbiMark />
            <div>
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                ORBI
              </span>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                Creative Operating System
              </p>
            </div>
          </Link>
          <Link
            href="/"
            className="text-[13px] font-medium text-secondary transition-colors hover:text-foreground"
          >
            Back to Generator
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24 pt-14">
        <div className="mb-10">
          <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.18em] text-muted">
            Settings
          </p>
          <h1 className="text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-foreground">
            Provider Settings
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-secondary">
            Configure API keys, models, and cost estimates for OpenAI and Gemini.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card p-6">
          <ProviderSettingsForm
            settings={settings}
            onChange={setSettings}
            openAiEnvConfigured={openAiEnvConfigured}
            onSave={handleSave}
            saved={saved}
          />
        </div>
      </main>
    </div>
  );
}
