import { ensureAdminAccount } from "@/server/ensure-admin";
import Link from "next/link";
import { getAgentDashboardStats } from "@/server/tickets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AgentDashboardPage() {
  await ensureAdminAccount();
  const stats = await getAgentDashboardStats();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Agent Dashboard</h1>
          <p className="text-sm text-slate-600">
            Live hosting support workload and response metrics.
          </p>
        </div>
        <Button asChild>
          <Link href="/agent/tickets">View All Tickets</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">Open Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.openCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.inProgressCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">
              Resolved This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.resolvedThisWeek}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">
              Avg First Reply
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {stats.avgFirstReplyMinutes !== null
                ? `${stats.avgFirstReplyMinutes}m`
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
