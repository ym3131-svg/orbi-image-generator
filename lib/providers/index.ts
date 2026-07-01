import { createGeminiProvider } from "@/lib/providers/gemini";
import { createOpenAIProvider } from "@/lib/providers/openai";
import { resolveGeminiImageModel } from "@/lib/providers/geminiModels";
import {
  assignPromptsToProviders,
  type GenerateImagesInput,
  type ImageResult,
  type ModelChoice,
  type ProviderCredentials,
  type ProviderName,
} from "@/lib/providers/types";

export async function generateImagesWithModel(
  model: ModelChoice,
  input: GenerateImagesInput,
  credentials: ProviderCredentials,
): Promise<ImageResult[]> {
  const assignments = assignPromptsToProviders(input.prompts, model);
  const grouped = new Map<ProviderName, string[]>();

  for (const assignment of assignments) {
    const existing = grouped.get(assignment.provider) ?? [];
    existing.push(assignment.prompt);
    grouped.set(assignment.provider, existing);
  }

  const results: ImageResult[] = [];

  for (const [provider, prompts] of grouped) {
    const providerInput: GenerateImagesInput = { ...input, prompts };
    const generated =
      provider === "openai"
        ? await createOpenAIProvider(credentials.openaiApiKey!).generateImages(
            providerInput,
          )
        : await createGeminiProvider(
            credentials.geminiApiKey!,
            resolveGeminiImageModel(credentials.geminiModelName),
          ).generateImages(providerInput);

    results.push(...generated);
  }

  const order = new Map(
    assignments.map((assignment, index) => [
      `${assignment.provider}:${assignment.prompt}`,
      index,
    ]),
  );

  return results.sort((a, b) => {
    const aIndex = order.get(`${a.provider}:${a.prompt}`) ?? 0;
    const bIndex = order.get(`${b.provider}:${b.prompt}`) ?? 0;
    return aIndex - bIndex;
  });
}

export * from "@/lib/providers/types";
export { createOpenAIProvider } from "@/lib/providers/openai";
export { createGeminiProvider } from "@/lib/providers/gemini";
