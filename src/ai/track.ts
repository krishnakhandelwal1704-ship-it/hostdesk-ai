import { db } from "@/db";
import { aiCalls } from "@/db/schema";
import { calculateCostUsd } from "./client";

export async function recordAiCall(params: {
  feature: "summarise" | "classify" | "draft_reply" | "embed";
  ticketId?: string | null;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  success: boolean;
  error?: string | null;
}) {
  const inputTokens = params.inputTokens ?? 0;
  const outputTokens = params.outputTokens ?? 0;
  const costUsd = calculateCostUsd(params.model, inputTokens, outputTokens);

  await db.insert(aiCalls).values({
    feature: params.feature,
    ticketId: params.ticketId ?? null,
    model: params.model,
    inputTokens,
    outputTokens,
    costUsd,
    latencyMs: params.latencyMs,
    success: params.success,
    error: params.error ?? null,
  });
}
