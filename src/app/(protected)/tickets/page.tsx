import { Suspense } from "react";
import Link from "next/link";
import { getCustomerTickets } from "@/server/tickets";
import { CustomerTicketBoard } from "@/components/CustomerTicketBoard";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function TicketListContent() {
  const tickets = await getCustomerTickets();
  return <CustomerTicketBoard tickets={tickets} />;
}

export default function CustomerTicketsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            My Support Tickets
          </h1>
          <p className="text-sm text-slate-600">
            Track your hosting requests, comment on thread updates, and get instant AI support.
          </p>
        </div>
        <Button asChild>
          <Link href="/tickets/new">+ Create Ticket</Link>
        </Button>
      </div>

      <Suspense
        fallback={
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-20 rounded-lg border border-slate-200 bg-white animate-pulse"
              />
            ))}
          </div>
        }
      >
        <TicketListContent />
      </Suspense>
    </div>
  );
}
