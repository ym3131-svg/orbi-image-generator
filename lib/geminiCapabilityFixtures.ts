/** Minimal 32×32 PNG — neutral gray square for capability probes. */
export const GEMINI_CAPABILITY_REFERENCE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAIklEQVR42u3OMQEAAAjDMMC/52ECvhBI08e1AQwMDAwMDBw1AAEGAP8YAAGl1Q1kAAAAAElFTkSuQmCC";

export function geminiCapabilityReferenceInlinePart(): {
  inlineData: { mimeType: string; data: string };
} {
  return {
    inlineData: {
      mimeType: "image/png",
      data: GEMINI_CAPABILITY_REFERENCE_PNG_BASE64,
    },
  };
}
