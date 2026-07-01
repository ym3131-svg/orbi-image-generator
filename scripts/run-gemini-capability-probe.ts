/**
 * Manual Gemini capability probe — calls REST API directly, no provider health checks.
 * Usage: npx tsx scripts/run-gemini-capability-probe.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { probeGeminiCapabilities } from "../lib/geminiCapabilityProbe";
import { DEFAULT_GEMINI_IMAGE_MODEL } from "@/lib/providers/geminiModels";

function loadEnvLocal(): void {
  const path = join(process.cwd(), ".env.local");
  if (!existsSync(path)) return;

  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key]) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

async function main() {
  loadEnvLocal();

  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const modelName =
    process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_IMAGE_MODEL;

  if (!apiKey) {
    console.log(JSON.stringify({ blocked: true, reason: "blocked by diagnostics" }));
    console.error(
      "No GEMINI_API_KEY in environment. Set GEMINI_API_KEY and re-run.",
    );
    process.exit(1);
  }

  console.log("[manual-probe] starting", { model: modelName });

  const report = await probeGeminiCapabilities({ apiKey, modelName });

  for (const test of report.tests) {
    console.log(
      JSON.stringify({
        test: test.id,
        label: test.label,
        success: test.success,
        status: test.status,
        error: test.error,
        latency: test.latency,
        model: test.model,
      }),
    );
  }

  console.log("[manual-probe] finished", {
    model: report.model,
    passed: report.tests.filter((t) => t.success).length,
    total: report.tests.length,
  });
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      blocked: true,
      reason: "blocked by diagnostics",
      message: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
