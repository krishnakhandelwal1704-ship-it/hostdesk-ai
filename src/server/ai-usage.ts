"use server";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { aiCalls } from "@/db/schema";
import { requireRole } from "@/server/permissions";

export async function getAiUsageStats() {
  await requireRole("admin");

  const [totals] = await db
    .select({
      totalCalls: sql<number>`count(*)::int`,
      totalTokens: sql<number>`coalesce(sum(${aiCalls.inputTokens} + ${aiCalls.outputTokens}), 0)::int`,
      monthlyCostUsd: sql<string>`coalesce(sum(${aiCalls.costUsd}) filter (where ${aiCalls.createdAt} >= date_trunc('month', now())), 0)::text`,
      failedCalls: sql<number>`count(*) filter (where ${aiCalls.success} = false)::int`,
    })
    .from(aiCalls);

  const byFeature = await db
    .select({
      feature: aiCalls.feature,
      calls: sql<number>`count(*)::int`,
      avgLatencyMs: sql<number>`coalesce(round(avg(${aiCalls.latencyMs})), 0)::int`,
    })
    .from(aiCalls)
    .groupBy(aiCalls.feature);

  const daily14d = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${aiCalls.createdAt}), 'YYYY-MM-DD')`,
      calls: sql<number>`count(*)::int`,
    })
    .from(aiCalls)
    .where(sql`${aiCalls.createdAt} >= now() - interval '14 days'`)
    .groupBy(sql`date_trunc('day', ${aiCalls.createdAt})`)
    .orderBy(sql`date_trunc('day', ${aiCalls.createdAt}) asc`);

  const slowestFeature =
    [...byFeature].sort((a, b) => b.avgLatencyMs - a.avgLatencyMs)[0] ?? null;

  const failureRate =
    totals.totalCalls > 0
      ? ((totals.failedCalls / totals.totalCalls) * 100).toFixed(1)
      : "0.0";

  return {
    totalCalls: totals.totalCalls,
    totalTokens: totals.totalTokens,
    monthlyCostUsd: Number(totals.monthlyCostUsd).toFixed(4),
    failureRate,
    slowestFeature,
    daily14d,
  };
}
