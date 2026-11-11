import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { tickets, ticketEvents, user } from "@/db/schema";
import { getOptionalUser } from "@/server/permissions";
import {
  createTicketSchema,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "@/server/tickets.schema";
import { inngest } from "@/inngest/client";

export async function GET(req: NextRequest) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const isStaff = currentUser.role === "agent" || currentUser.role === "admin";

  if (!isStaff) {
    const rows = await db
      .select({
        id: tickets.id,
        title: tickets.title,
        status: tickets.status,
        updatedAt: tickets.updatedAt,
        createdAt: tickets.createdAt,
      })
      .from(tickets)
      .where(eq(tickets.customerId, currentUser.id))
      .orderBy(desc(tickets.updatedAt));

    return NextResponse.json({ tickets: rows, total: rows.length });
  }

  const page = Math.max(1, Number(sp.get("page") || "1"));
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  const status = sp.get("status");
  const priority = sp.get("priority");
  const category = sp.get("category");
  const mine = sp.get("mine");
  const q = sp.get("q");

  if (status) conditions.push(eq(tickets.status, status as TicketStatus));
  if (priority) conditions.push(eq(tickets.priority, priority as TicketPriority));
  if (category) conditions.push(eq(tickets.category, category as TicketCategory));
  if (mine === "1") conditions.push(eq(tickets.assigneeId, currentUser.id));
  if (q && q.trim()) conditions.push(ilike(tickets.title, `%${q.trim()}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tickets)
    .where(whereClause);

  const rows = await db
    .select({
      id: tickets.id,
      title: tickets.title,
      status: tickets.status,
      priority: tickets.priority,
      category: tickets.category,
      aiSummary: tickets.aiSummary,
      aiSuggestedCategory: tickets.aiSuggestedCategory,
      aiSuggestedPriority: tickets.aiSuggestedPriority,
      aiSentiment: tickets.aiSentiment,
      aiStatus: tickets.aiStatus,
      updatedAt: tickets.updatedAt,
      createdAt: tickets.createdAt,
      customerName: user.name,
      assigneeId: tickets.assigneeId,
    })
    .from(tickets)
    .innerJoin(user, eq(tickets.customerId, user.id))
    .where(whereClause)
    .orderBy(desc(tickets.updatedAt))
    .limit(pageSize)
    .offset(offset);

  return NextResponse.json({
    tickets: rows,
    total: count,
    page,
    totalPages: Math.max(1, Math.ceil(count / pageSize)),
  });
}

export async function POST(req: NextRequest) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createTicketSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const created = await db.transaction(async (tx) => {
    const [newTicket] = await tx
      .insert(tickets)
      .values({
        title: parsed.data.title,
        description: parsed.data.description,
        status: "open",
        customerId: currentUser.id,
        aiStatus: "pending",
      })
      .returning();

    await tx.insert(ticketEvents).values({
      ticketId: newTicket.id,
      actorId: currentUser.id,
      type: "created",
      fromValue: null,
      toValue: "open",
    });

    return newTicket;
  });

  inngest
    .send({
      name: "ticket/created",
      data: { ticketId: created.id },
    })
    .catch(() => {
      // Optional when Inngest CLI is not running
    });

  return NextResponse.json(
    { ok: true, ticketId: created.id, ticket: created },
    { status: 201 }
  );
}
