import type { ModelChoice } from "@/lib/providers/types";
import {
  campaignProviderLabel,
  referenceStrengthLabel,
  type CampaignProviderPreference,
  type ReferenceStrengthLevel,
} from "@/lib/campaignGeneration";

export function referenceStrengthSegmentLabel(
  level: ReferenceStrengthLevel,
): string {
  switch (level) {
    case "low":
      return "25%";
    case "medium":
      return "50%";
    case "high":
      return "75%";
    case "very-high":
      return "100%";
    default:
      return referenceStrengthLabel(level);
  }
}

export function campaignModelLabel(
  preference: CampaignProviderPreference,
): string {
  switch (preference) {
    case "auto":
      return "Auto · Best";
    case "openai":
      return "OpenAI";
    case "gemini":
      return "Gemini";
    case "both":
      return "Both · Dual";
    default:
      return campaignProviderLabel(preference);
  }
}

export function modelChoiceLabel(model: ModelChoice): string {
  switch (model) {
    case "openai":
      return "OpenAI";
    case "gemini":
      return "Gemini";
    case "both":
      return "Both · Dual";
    default:
      return model;
  }
}
