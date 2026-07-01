"use client";

import {
  EMPTY_PROVIDER_SETTINGS,
  formatCost,
  isGeminiConnected,
  isOpenAiConnected,
  maskApiKey,
  type ProviderConfig,
  type ProviderName,
  type ProviderSettings,
} from "@/lib/providerSettings";
import { GEMINI_PROVIDER_SETTINGS_HELPER } from "@/lib/geminiProviderDiagnostics";
import { GEMINI_IMAGE_MODEL_OPTIONS } from "@/lib/providers/geminiModels";

function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
        connected
          ? "bg-emerald-500/10 text-emerald-400"
          : "bg-surface text-muted"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          connected ? "bg-emerald-400" : "bg-muted"
        }`}
      />
      {connected ? "Connected" : "Not Connected"}
    </span>
  );
}

function ProviderSection({
  provider,
  label,
  config,
  connected,
  envHint,
  onChange,
}: {
  provider: ProviderName;
  label: string;
  config: ProviderConfig;
  connected: boolean;
  envHint?: string;
  onChange: (provider: ProviderName, patch: Partial<ProviderConfig>) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          {label}
        </h3>
        <ConnectionBadge connected={connected} />
      </div>

      {envHint && (
        <p className="mb-4 text-[13px] leading-relaxed text-secondary">
          {envHint}
        </p>
      )}

      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-[13px] font-medium text-secondary">
            API Key
          </label>
          <input
            type="password"
            value={config.apiKey}
            onChange={(e) => onChange(provider, { apiKey: e.target.value })}
            placeholder={provider === "openai" ? "sk-..." : "AIza..."}
            className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          <p className="mt-1.5 text-[12px] text-muted">
            Saved locally: {maskApiKey(config.apiKey)}
          </p>
        </div>

        <div>
          <label className="mb-2 block text-[13px] font-medium text-secondary">
            {provider === "gemini" ? "Image Model" : "Model Name"}
          </label>
          {provider === "gemini" ? (
            <select
              value={config.modelName}
              onChange={(e) =>
                onChange(provider, { modelName: e.target.value })
              }
              className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] text-foreground outline-none transition-all focus:border-accent focus:ring-2 focus:ring-accent/30"
            >
              {GEMINI_IMAGE_MODEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={config.modelName}
              onChange={(e) =>
                onChange(provider, { modelName: e.target.value })
              }
              placeholder="gpt-image-1"
              className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          )}
          <p className="mt-1.5 text-[12px] text-muted">
            {provider === "openai"
              ? "GPT Image: gpt-image-1, gpt-image-1.5. DALL·E: dall-e-3."
              : "Select an explicit Gemini image-generation model."}
          </p>
        </div>

        <div>
          <label className="mb-2 block text-[13px] font-medium text-secondary">
            Cost per Image (USD)
          </label>
          <input
            type="number"
            min={0}
            step={0.01}
            value={config.costPerImage}
            onChange={(e) =>
              onChange(provider, {
                costPerImage: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] text-foreground outline-none transition-all focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          <p className="mt-1.5 text-[12px] text-muted">
            Used for cost estimates · {formatCost(config.costPerImage)} per image
          </p>
        </div>
      </div>
    </div>
  );
}

export function ProviderSettingsForm({
  settings,
  onChange,
  openAiEnvConfigured,
  onSave,
  saved,
}: {
  settings: ProviderSettings;
  onChange: (settings: ProviderSettings) => void;
  openAiEnvConfigured: boolean;
  onSave: () => void;
  saved?: boolean;
}) {
  function patchProvider(
    provider: ProviderName,
    patch: Partial<ProviderConfig>,
  ) {
    onChange({
      ...settings,
      [provider]: { ...settings[provider], ...patch },
    });
  }

  const openAiConnected = isOpenAiConnected(settings, openAiEnvConfigured);
  const geminiConnected = isGeminiConnected(settings);

  return (
    <div className="space-y-5">
      <ProviderSection
        provider="openai"
        label="OpenAI"
        config={settings.openai}
        connected={openAiConnected}
        envHint={
          openAiEnvConfigured
            ? "Server .env.local key detected. You can also add a local key below."
            : "Add an API key below, or set OPENAI_API_KEY in .env.local on the server."
        }
        onChange={patchProvider}
      />

      <ProviderSection
        provider="gemini"
        label="Gemini"
        config={settings.gemini}
        connected={geminiConnected}
        envHint={GEMINI_PROVIDER_SETTINGS_HELPER}
        onChange={patchProvider}
      />

      <div className="flex items-center justify-between gap-4 border-t border-divider pt-5">
        <p className="text-[12px] leading-relaxed text-muted">
          Keys are stored in this browser and sent to server routes only during
          generation.
        </p>
        <button
          type="button"
          onClick={onSave}
          className="shrink-0 rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-accent-hover"
        >
          {saved ? "Saved" : "Save Settings"}
        </button>
      </div>
    </div>
  );
}

export function createEmptyProviderSettingsDraft(): ProviderSettings {
  return {
    openai: { ...EMPTY_PROVIDER_SETTINGS.openai },
    gemini: { ...EMPTY_PROVIDER_SETTINGS.gemini },
  };
}
