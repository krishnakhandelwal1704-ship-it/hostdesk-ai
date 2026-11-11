import { createOpenAI } from "@ai-sdk/openai";
import { env } from "@/lib/env";

const openai = createOpenAI({
  apiKey: env.OPENAI_API_KEY || "sk-placeholder-for-dev",
});

export const fastModel = openai("gpt-4o-mini");
export const smartModel = openai("gpt-4o");
export const embeddingModel = openai.embedding("text-embedding-3-small");

export const MODEL_PRICES_PER_1M: Record<
  string,
  { input: number; output: number }
> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10.0 },
  "text-embedding-3-small": { input: 0.02, output: 0.0 },
};

export function calculateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): string {
  const pricing = MODEL_PRICES_PER_1M[model] ?? { input: 0.15, output: 0.6 };
  const cost =
    (inputTokens / 1_000_000) * pricing.input +
    (outputTokens / 1_000_000) * pricing.output;
  return cost.toFixed(6);
}
