import type { OutputQuality } from "@/lib/promptGenerator";

export function minLongestSideForQuality(outputQuality: OutputQuality): number {
  return outputQuality === "4k" ? 3500 : 2000;
}

export function mapOutputQualityToGeminiImageSize(
  outputQuality: OutputQuality,
): "2K" | "4K" {
  return outputQuality === "4k" ? "4K" : "2K";
}
