import Link from "next/link";
import { getAgentTickets } from "@/server/tickets";
import { TicketFilterBar } from "@/components/TicketFilterBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AgentTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    priority?: string;
    category?: string;
    mine?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page || "1");
  const data = await getAgentTickets({
    status: sp.status,
    priority: sp.priority,
    category: sp.category,
    mine: sp.mine === "1",
    q: sp.q,
    page,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            All Support Tickets
          </h1>
          <p className="text-sm text-slate-600">
            Filter, search, triage, and respond to customer tickets ({data.total} total).
          </p>
        </div>
        <Button asChild>
          <Link href="/tickets/new">+ Create Ticket</Link>
        </Button>
      </div>

      <TicketFilterBar
        initialStatus={sp.status}
        initialPriority={sp.priority}
        initialCategory={sp.category}
        initialMine={sp.mine}
        initialQuery={sp.q}
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No tickets match your current filters.
                  </td>
                </tr>
              ) : (
                data.rows.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/tickets/${t.id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {t.title}
                      </Link>
                      {t.aiSummary && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          AI: {t.aiSummary}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.customerName}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize">
                        {t.status.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {t.priority || "—"}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {t.category ? t.category.replaceAll("_", " ") : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(t.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          Page {data.page} of {data.totalPages}
        </span>
        <div className="flex gap-2">
          {data.page > 1 && (
            <Button asChild variant="outline" size="sm">
              <Link
                href={`/agent/tickets?page=${data.page - 1}&status=${sp.status || ""}&priority=${sp.priority || ""}&category=${sp.category || ""}&mine=${sp.mine || ""}&q=${sp.q || ""}`}
              >
                Previous
              </Link>
            </Button>
          )}
          {data.page < data.totalPages && (
            <Button asChild variant="outline" size="sm">
              <Link
                href={`/agent/tickets?page=${data.page + 1}&status=${sp.status || ""}&priority=${sp.priority || ""}&category=${sp.category || ""}&mine=${sp.mine || ""}&q=${sp.q || ""}`}
              >
                Next
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
