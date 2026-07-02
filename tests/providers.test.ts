import { describe, expect, it } from "vitest";
import { assignPromptsToProviders } from "@/lib/providers/types";

describe("assignPromptsToProviders", () => {
  const prompts = ["a", "b", "c", "d"];

  it("routes everything to the selected single provider", () => {
    expect(
      assignPromptsToProviders(prompts, "openai").every(
        (a) => a.provider === "openai",
      ),
    ).toBe(true);
    expect(
      assignPromptsToProviders(prompts, "gemini").every(
        (a) => a.provider === "gemini",
      ),
    ).toBe(true);
  });

  it("splits evenly for both, openai first", () => {
    const assignments = assignPromptsToProviders(prompts, "both");
    expect(assignments.map((a) => a.provider)).toEqual([
      "openai",
      "openai",
      "gemini",
      "gemini",
    ]);
    expect(assignments.map((a) => a.prompt)).toEqual(prompts);
  });

  it("gives gemini the extra prompt on odd counts", () => {
    const assignments = assignPromptsToProviders(["a", "b", "c"], "both");
    expect(assignments.map((a) => a.provider)).toEqual([
      "openai",
      "gemini",
      "gemini",
    ]);
  });
});
