import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets, comments, ticketEvents } from "@/db/schema";
import { getOptionalUser } from "@/server/permissions";
import { addCommentSchema } from "@/server/tickets.schema";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const raw = await req.json().catch(() => null);
  const parsed = addCommentSchema.safeParse({ ...raw, ticketId: id });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid comment" },
      { status: 400 }
    );
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const isStaff = currentUser.role === "agent" || currentUser.role === "admin";
  if (!isStaff && ticket.customerId !== currentUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (ticket.status === "closed") {
    return NextResponse.json(
      { error: "Closed tickets cannot receive comments" },
      { status: 400 }
    );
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
    } = { updatedAt: new Date() };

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

  return NextResponse.json({ ok: true }, { status: 201 });
}
