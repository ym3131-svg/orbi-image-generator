export type GeminiCapabilityTestId =
  | "text"
  | "simple-image"
  | "single-reference"
  | "multi-reference";

export type GeminiCapabilityTestResult = {
  id: GeminiCapabilityTestId;
  label: string;
  success: boolean;
  model: string;
  status: string;
  error: string | null;
  latency: number;
};

export type GeminiCapabilityReport = {
  model: string;
  tests: GeminiCapabilityTestResult[];
};

export function geminiCapabilitySummaryLines(
  tests: GeminiCapabilityTestResult[],
): string[] {
  if (tests.length === 0) return [];

  if (tests.every((test) => test.success)) {
    return ["✓ All"];
  }

  return tests.map(
    (test) => `${test.success ? "✓" : "✗"} ${test.label}`,
  );
}

export function geminiCapabilityHeadline(
  tests: GeminiCapabilityTestResult[],
): string {
  if (tests.length === 0) return "Not tested";
  if (tests.every((test) => test.success)) return "All capabilities available";
  if (tests[0]?.success && !tests.slice(1).every((test) => test.success)) {
    return "Partial capability";
  }
  if (tests[0]?.success && tests.slice(1).every((test) => !test.success)) {
    return "Text only";
  }
  return "Capability limited";
}
