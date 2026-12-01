import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ensureAdminAccount } from "@/server/ensure-admin";
import { requireRole } from "@/server/permissions";
import { getTicketById } from "@/server/tickets";
import { TicketWorkspace } from "@/components/TicketWorkspace";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function AdminTicketDetailContent({ id }: { id: string }) {
  await ensureAdminAccount();
  await requireRole("agent");

  const data = await getTicketById(id);
  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/tickets">← Back to Admin Ticket Queue</Link>
        </Button>
        <span className="text-xs text-slate-500">
          Live synced with User Ticket Thread
        </span>
      </div>

      <TicketWorkspace
        role={data.role}
        ticket={data.ticket}
        comments={data.comments}
        events={data.events}
        agents={data.agents}
      />
    </div>
  );
}

export default async function AdminTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading admin ticket workspace...
        </div>
      }
    >
      <AdminTicketDetailContent id={id} />
    </Suspense>
  );
}
