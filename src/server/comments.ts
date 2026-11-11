"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets, comments, ticketEvents } from "@/db/schema";
import { requireUser } from "@/server/permissions";
import { addCommentSchema } from "@/server/tickets.schema";

export async function addComment(rawInput: {
  ticketId: string;
  body: string;
  isInternal?: boolean;
  aiAssisted?: boolean;
}) {
  const currentUser = await requireUser();
  const parsed = addCommentSchema.safeParse(rawInput);

  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message || "Invalid comment input",
    };
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, parsed.data.ticketId))
    .limit(1);

  if (!ticket) {
    return { ok: false as const, error: "Ticket not found" };
  }

  const isStaff = currentUser.role === "agent" || currentUser.role === "admin";

  if (!isStaff && ticket.customerId !== currentUser.id) {
    return { ok: false as const, error: "Not authorized to comment on this ticket" };
  }

  if (ticket.status === "closed") {
    return { ok: false as const, error: "Closed tickets cannot receive comments" };
  }

  const finalIsInternal = isStaff ? Boolean(parsed.data.isInternal) : false;
  const finalAiAssisted = isStaff ? Boolean(parsed.data.aiAssisted) : false;

  await db.transaction(async (tx) => {
    await tx.insert(comments).values({
      ticketId: ticket.id,
      authorId: currentUser.id,
      body: parsed.data.body,
      isInternal: finalIsInternal,
      aiAssisted: finalAiAssisted,
    });

    const ticketUpdates: {
      updatedAt: Date;
      status?: "in_progress";
      firstResponseAt?: Date;
    } = {
      updatedAt: new Date(),
    };

    if (!isStaff && ticket.status === "waiting_on_customer") {
      ticketUpdates.status = "in_progress";
      await tx.insert(ticketEvents).values({
        ticketId: ticket.id,
        actorId: currentUser.id,
        type: "status_changed",
        fromValue: "waiting_on_customer",
        toValue: "in_progress",
      });
    }

    if (isStaff && !finalIsInternal && !ticket.firstResponseAt) {
      ticketUpdates.firstResponseAt = new Date();
    }

    await tx
      .update(tickets)
      .set(ticketUpdates)
      .where(eq(tickets.id, ticket.id));
  });

  revalidatePath(`/tickets/${ticket.id}`);
  revalidatePath("/tickets");
  revalidatePath("/agent/tickets");
  revalidatePath("/agent");

  return { ok: true as const };
}
