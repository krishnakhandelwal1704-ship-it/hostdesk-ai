import { Suspense } from "react";
import Link from "next/link";
import { ensureAdminAccount } from "@/server/ensure-admin";
import { getAgentDashboardStats } from "@/server/tickets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function formatUtcShort(input: Date | string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

async function AdminOverviewContent() {
  await ensureAdminAccount();
  const stats = await getAgentDashboardStats();

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">Open Tickets</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {stats.openCount}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">In Progress</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {stats.inProgressCount}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">Resolved (7d)</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {stats.resolvedThisWeek}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">Urgent Queue</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {stats.urgentCount}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-slate-500">Avg First Reply</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">
              {stats.avgFirstReplyMinutes !== null
                ? `${stats.avgFirstReplyMinutes}m`
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base text-slate-900">
              Recent Customer Tickets
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Open any ticket to inspect user comments, update status, and send an admin reply.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/admin/tickets">All Tickets Queue</Link>
          </Button>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {stats.recentTickets.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No tickets found yet.</p>
          ) : (
            stats.recentTickets.map((t) => (
              <div
                key={t.id}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <Link
                    href={`/admin/tickets/${t.id}`}
                    className="font-medium text-slate-900 hover:underline block truncate"
                  >
                    {t.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>User: {t.customerName}</span>
                    {t.category && (
                      <Badge variant="outline" className="capitalize text-[11px]">
                        {t.category.replaceAll("_", " ")}
                      </Badge>
                    )}
                    <span>Updated {formatUtcShort(t.updatedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="capitalize">
                    {t.status.replaceAll("_", " ")}
                  </Badge>
                  <Button asChild size="sm">
                    <Link href={`/admin/tickets/${t.id}`}>Reply to User</Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Admin Overview
          </h1>
          <p className="text-sm text-slate-600">
            Manage incoming user tickets, reply to user comments, and track support status.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/tickets">Open All Tickets Queue</Link>
        </Button>
      </div>

      <Suspense
        fallback={
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        }
      >
        <AdminOverviewContent />
      </Suspense>
    </div>
  );
}
