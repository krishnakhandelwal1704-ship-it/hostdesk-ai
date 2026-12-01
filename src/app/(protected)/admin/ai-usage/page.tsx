import { getAiUsageStats } from "@/server/ai-usage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminAiUsagePage() {
  const stats = await getAiUsageStats();
  const maxCalls = Math.max(1, ...stats.daily14d.map((d) => d.calls));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          AI Usage & Cost
        </h1>
        <p className="text-sm text-slate-600">
          Monitor model calls, token volume, monthly spend, error rate, and latency.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Total Calls</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.totalCalls}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Total Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {stats.totalTokens.toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">
              Est. Cost (Month)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">${stats.monthlyCostUsd}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Failure Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.failureRate}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">
              Slowest Feature
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-bold">
              {stats.slowestFeature
                ? `${stats.slowestFeature.feature} (${stats.slowestFeature.avgLatencyMs}ms)`
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">AI Calls — Last 14 Days</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.daily14d.length === 0 ? (
            <p className="text-sm text-slate-500">No AI calls recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.daily14d.map((d) => (
                <div key={d.day} className="flex items-center gap-3 text-xs">
                  <span className="w-24 font-mono text-slate-600">{d.day}</span>
                  <div className="flex-1 bg-slate-100 rounded h-5 overflow-hidden">
                    <div
                      className="bg-slate-900 h-full"
                      style={{
                        width: `${Math.max(4, Math.round((d.calls / maxCalls) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="w-10 text-right font-medium text-slate-800">
                    {d.calls}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
