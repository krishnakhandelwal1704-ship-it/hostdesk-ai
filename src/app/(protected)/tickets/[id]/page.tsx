import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTicketById } from "@/server/tickets";
import { TicketWorkspace } from "@/components/TicketWorkspace";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function TicketDetailContent({ id }: { id: string }) {
  const data = await getTicketById(id);
  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href={data.role === "customer" ? "/tickets" : "/agent/tickets"}>
            ← Back to Tickets
          </Link>
        </Button>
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

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading ticket details...
        </div>
      }
    >
      <TicketDetailContent id={id} />
    </Suspense>
  );
}
