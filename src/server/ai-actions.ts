"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets, ticketEvents } from "@/db/schema";
import { requireRole } from "@/server/permissions";
import { inngest } from "@/inngest/client";

export async function acceptAiSuggestions(ticketId: string) {
  const actor = await requireRole("agent");

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!ticket) {
    throw new Error("Ticket not found");
  }

  const nextCategory = ticket.aiSuggestedCategory ?? ticket.category;
  const nextPriority = ticket.aiSuggestedPriority ?? ticket.priority;

  await db.transaction(async (tx) => {
    await tx
      .update(tickets)
      .set({
        category: nextCategory,
        priority: nextPriority,
        updatedAt: new Date(),
      })
      .where(eq(tickets.id, ticketId));

    await tx.insert(ticketEvents).values({
      ticketId,
      actorId: actor.id,
      type: "ai_suggestions_accepted",
      fromValue: `${ticket.category ?? "none"}/${ticket.priority ?? "none"}`,
      toValue: `${nextCategory ?? "none"}/${nextPriority ?? "none"}`,
    });
  });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
}

export async function retryAiTriage(ticketId: string) {
  await requireRole("agent");

  await db
    .update(tickets)
    .set({ aiStatus: "pending", updatedAt: new Date() })
    .where(eq(tickets.id, ticketId));

  inngest
    .send({
      name: "ticket/created",
      data: { ticketId },
    })
    .catch(() => {
      // Optional when Inngest CLI is not running
    });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
}
