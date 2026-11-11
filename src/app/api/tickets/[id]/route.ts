import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { tickets, comments, ticketEvents, user } from "@/db/schema";
import { getOptionalUser } from "@/server/permissions";
import {
  ALLOWED_STATUS_TRANSITIONS,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "@/server/tickets.schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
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

  const commentFilter = isStaff
    ? eq(comments.ticketId, id)
    : and(eq(comments.ticketId, id), eq(comments.isInternal, false));

  const ticketComments = await db
    .select({
      id: comments.id,
      body: comments.body,
      isInternal: comments.isInternal,
      aiAssisted: comments.aiAssisted,
      createdAt: comments.createdAt,
      authorId: comments.authorId,
      authorName: user.name,
      authorRole: user.role,
    })
    .from(comments)
    .innerJoin(user, eq(comments.authorId, user.id))
    .where(commentFilter)
    .orderBy(asc(comments.createdAt));

  if (!isStaff) {
    return NextResponse.json({
      role: currentUser.role,
      ticket: {
        id: ticket.id,
        title: ticket.title,
        description: ticket.description,
        status: ticket.status,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
      },
      comments: ticketComments.map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.createdAt,
        authorName: c.authorName,
        authorRole: c.authorRole,
        isInternal: false,
      })),
      events: [],
      agents: [],
    });
  }

  const events = await db
    .select({
      id: ticketEvents.id,
      type: ticketEvents.type,
      fromValue: ticketEvents.fromValue,
      toValue: ticketEvents.toValue,
      createdAt: ticketEvents.createdAt,
      actorName: user.name,
    })
    .from(ticketEvents)
    .leftJoin(user, eq(ticketEvents.actorId, user.id))
    .where(eq(ticketEvents.ticketId, id))
    .orderBy(desc(ticketEvents.createdAt));

  const agents = await db
    .select({ id: user.id, name: user.name, role: user.role })
    .from(user)
    .where(sql`${user.role} IN ('agent', 'admin')`);

  return NextResponse.json({
    role: currentUser.role,
    ticket,
    comments: ticketComments,
    events,
    agents,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isStaff = currentUser.role === "agent" || currentUser.role === "admin";
  if (!isStaff) {
    return NextResponse.json(
      { error: "Forbidden: agents and admins only" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const payload = await req.json().catch(() => null);

  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    const updates: {
      updatedAt: Date;
      status?: TicketStatus;
      priority?: TicketPriority;
      category?: TicketCategory;
      assigneeId?: string | null;
    } = { updatedAt: new Date() };

    if (payload?.status && payload.status !== existing.status) {
      const nextStatus = payload.status as TicketStatus;
      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] || [];
      if (!allowed.includes(nextStatus)) {
        throw new Error(
          `Invalid status transition from ${existing.status} to ${nextStatus}`
        );
      }
      updates.status = nextStatus;
      await tx.insert(ticketEvents).values({
        ticketId: id,
        actorId: currentUser.id,
        type: "status_changed",
        fromValue: existing.status,
        toValue: nextStatus,
      });
    }

    if (
      typeof payload?.priority === "string" &&
      payload.priority !== existing.priority
    ) {
      updates.priority = payload.priority as TicketPriority;
      await tx.insert(ticketEvents).values({
        ticketId: id,
        actorId: currentUser.id,
        type: "priority_changed",
        fromValue: existing.priority ?? "none",
        toValue: payload.priority,
      });
    }

    if (
      typeof payload?.category === "string" &&
      payload.category !== existing.category
    ) {
      updates.category = payload.category as TicketCategory;
      await tx.insert(ticketEvents).values({
        ticketId: id,
        actorId: currentUser.id,
        type: "category_changed",
        fromValue: existing.category ?? "none",
        toValue: payload.category,
      });
    }

    if (
      payload?.assigneeId !== undefined &&
      payload.assigneeId !== existing.assigneeId
    ) {
      const nextAssignee = payload.assigneeId || null;
      updates.assigneeId = nextAssignee;
      await tx.insert(ticketEvents).values({
        ticketId: id,
        actorId: currentUser.id,
        type: "assigned",
        fromValue: existing.assigneeId ?? "unassigned",
        toValue: nextAssignee ?? "unassigned",
      });
    }

    await tx.update(tickets).set(updates).where(eq(tickets.id, id));
  });

  return NextResponse.json({ ok: true });
}
