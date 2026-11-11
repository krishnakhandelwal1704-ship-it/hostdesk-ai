"use server";

import { revalidatePath } from "next/cache";
import { and, asc, desc, eq, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { tickets, comments, ticketEvents, user } from "@/db/schema";
import { getOptionalUser, requireRole, requireUser } from "@/server/permissions";
import {
  ALLOWED_STATUS_TRANSITIONS,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "@/server/tickets.schema";

const STARTER_CUSTOMER_TICKETS: {
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: TicketCategory;
  aiSummary: string;
  aiSentiment: "positive" | "neutral" | "negative";
  initialComment: string;
}[] = [
  {
    title: "502 Bad Gateway on production site after plugin update",
    description:
      "Our production site started returning 502 Bad Gateway shortly after updating plugins. Need help checking PHP-FPM workers and error logs.",
    status: "open",
    priority: "urgent",
    category: "application",
    aiSummary: "Production 502 Bad Gateway post-plugin update; check PHP-FPM & logs.",
    aiSentiment: "negative",
    initialComment:
      "Hi team, this started around 10:15 AM today. Can admin check if PHP-FPM or memory limit hit a bottleneck?",
  },
  {
    title: "Let's Encrypt SSL renewal failing for custom domain",
    description:
      "Auto-renewal for our domain SSL certificate failed during validation. DNS A record points to the server IP.",
    status: "in_progress",
    priority: "high",
    category: "domain_ssl",
    aiSummary: "Let's Encrypt SSL renewal failing despite A record pointing to server.",
    aiSentiment: "neutral",
    initialComment:
      "We also checked port 80/443 rules. Please let us know if HTTP-01 challenge needs a retry.",
  },
  {
    title: "High CPU & RAM usage spikes during peak traffic hours",
    description:
      "CPU load occasionally jumps above 85% and RAM usage gets tight during evening traffic. Looking for safe optimization steps.",
    status: "waiting_on_customer",
    priority: "medium",
    category: "server_issue",
    aiSummary: "Evening CPU/RAM spikes; caching and worker tuning recommended.",
    aiSentiment: "neutral",
    initialComment:
      "Should we enable full-page caching first or adjust PHP-FPM max children?",
  },
  {
    title: "How to verify daily automated backups before a restore?",
    description:
      "Want to confirm the latest daily backup snapshot date and make sure restoring won't miss recent database changes.",
    status: "open",
    priority: "low",
    category: "backup_migration",
    aiSummary: "Customer asking to verify daily backup snapshot before restore.",
    aiSentiment: "positive",
    initialComment:
      "Please share which snapshot is cleanest for today's restore check.",
  },
];

async function ensureStarterTicketsForCustomer(customerId: string) {
  const existing = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(eq(tickets.customerId, customerId))
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  for (const item of STARTER_CUSTOMER_TICKETS) {
    const [created] = await db
      .insert(tickets)
      .values({
        title: item.title,
        description: item.description,
        status: item.status,
        priority: item.priority,
        category: item.category,
        customerId,
        aiSummary: item.aiSummary,
        aiSuggestedCategory: item.category,
        aiSuggestedPriority: item.priority,
        aiSentiment: item.aiSentiment,
        aiStatus: "done",
      })
      .returning({ id: tickets.id });

    if (created) {
      await db.insert(comments).values({
        ticketId: created.id,
        authorId: customerId,
        body: item.initialComment,
        isInternal: false,
        aiAssisted: false,
      });

      await db.insert(ticketEvents).values({
        ticketId: created.id,
        actorId: customerId,
        type: "created",
        fromValue: null,
        toValue: item.status,
      });
    }
  }
}

export async function getCustomerTickets() {
  const currentUser = await requireUser();

  await ensureStarterTicketsForCustomer(currentUser.id);

  const rows = await db
    .select({
      id: tickets.id,
      title: tickets.title,
      description: tickets.description,
      status: tickets.status,
      priority: tickets.priority,
      category: tickets.category,
      updatedAt: tickets.updatedAt,
      createdAt: tickets.createdAt,
      commentCount: sql<number>`(
        select count(*)::int from ${comments}
        where ${comments.ticketId} = ${tickets.id}
        and ${comments.isInternal} = false
      )`,
    })
    .from(tickets)
    .where(eq(tickets.customerId, currentUser.id))
    .orderBy(desc(tickets.updatedAt));

  return rows;
}

export async function getAgentTickets(filters?: {
  status?: string;
  priority?: string;
  category?: string;
  mine?: boolean;
  q?: string;
  page?: number;
}) {
  const staff = await requireRole("agent");

  const page = Math.max(1, filters?.page ?? 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (filters?.status) {
    conditions.push(eq(tickets.status, filters.status as TicketStatus));
  }
  if (filters?.priority) {
    conditions.push(eq(tickets.priority, filters.priority as TicketPriority));
  }
  if (filters?.category) {
    conditions.push(eq(tickets.category, filters.category as TicketCategory));
  }
  if (filters?.mine) {
    conditions.push(eq(tickets.assigneeId, staff.id));
  }
  if (filters?.q && filters.q.trim()) {
    conditions.push(ilike(tickets.title, `%${filters.q.trim()}%`));
  }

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

  return {
    rows,
    total: count,
    page,
    totalPages: Math.max(1, Math.ceil(count / pageSize)),
  };
}

export async function getAgentDashboardStats() {
  await requireRole("agent");

  const allTickets = await db
    .select({
      status: tickets.status,
      priority: tickets.priority,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      firstResponseAt: tickets.firstResponseAt,
    })
    .from(tickets);

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let openCount = 0;
  let inProgressCount = 0;
  let waitingCount = 0;
  let resolvedThisWeek = 0;
  let urgentCount = 0;
  let replySumMinutes = 0;
  let replyCount = 0;

  for (const t of allTickets) {
    if (t.status === "open") openCount++;
    if (t.status === "in_progress") inProgressCount++;
    if (t.status === "waiting_on_customer") waitingCount++;
    if (
      (t.status === "resolved" || t.status === "closed") &&
      new Date(t.updatedAt).getTime() >= sevenDaysAgo
    ) {
      resolvedThisWeek++;
    }
    if (t.priority === "urgent") urgentCount++;
    if (t.firstResponseAt) {
      const diffMins =
        (new Date(t.firstResponseAt).getTime() -
          new Date(t.createdAt).getTime()) /
        60000;
      if (diffMins >= 0) {
        replySumMinutes += diffMins;
        replyCount++;
      }
    }
  }

  const recentTickets = await db
    .select({
      id: tickets.id,
      title: tickets.title,
      status: tickets.status,
      priority: tickets.priority,
      category: tickets.category,
      updatedAt: tickets.updatedAt,
      customerName: user.name,
    })
    .from(tickets)
    .innerJoin(user, eq(tickets.customerId, user.id))
    .orderBy(desc(tickets.updatedAt))
    .limit(6);

  return {
    totalTickets: allTickets.length,
    openCount,
    inProgressCount,
    waitingCount,
    resolvedThisWeek,
    urgentCount,
    avgFirstReplyMinutes:
      replyCount > 0 ? Math.round(replySumMinutes / replyCount) : null,
    recentTickets,
  };
}

export async function getTicketById(id: string) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return null;
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);

  if (!ticket) {
    return null;
  }

  const isStaff = currentUser.role === "agent" || currentUser.role === "admin";
  if (!isStaff && ticket.customerId !== currentUser.id) {
    return null;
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
    return {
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
    };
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

  return {
    role: currentUser.role,
    ticket,
    comments: ticketComments,
    events,
    agents,
  };
}

export async function changeStatus(ticketId: string, nextStatus: TicketStatus) {
  const actor = await requireRole("agent");

  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!existing) {
    throw new Error("Ticket not found");
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `Invalid status transition from ${existing.status} to ${nextStatus}`
    );
  }

  await db.transaction(async (tx) => {
    await tx
      .update(tickets)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId));

    await tx.insert(ticketEvents).values({
      ticketId,
      actorId: actor.id,
      type: "status_changed",
      fromValue: existing.status,
      toValue: nextStatus,
    });
  });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
  revalidatePath("/tickets");
}

export async function changePriority(
  ticketId: string,
  nextPriority: TicketPriority
) {
  const actor = await requireRole("agent");

  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!existing) {
    throw new Error("Ticket not found");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(tickets)
      .set({ priority: nextPriority, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId));

    await tx.insert(ticketEvents).values({
      ticketId,
      actorId: actor.id,
      type: "priority_changed",
      fromValue: existing.priority ?? "none",
      toValue: nextPriority,
    });
  });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
}

export async function changeCategory(
  ticketId: string,
  nextCategory: TicketCategory
) {
  const actor = await requireRole("agent");

  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!existing) {
    throw new Error("Ticket not found");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(tickets)
      .set({ category: nextCategory, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId));

    await tx.insert(ticketEvents).values({
      ticketId,
      actorId: actor.id,
      type: "category_changed",
      fromValue: existing.category ?? "none",
      toValue: nextCategory,
    });
  });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
}

export async function assignTicket(ticketId: string, assigneeId: string | null) {
  const actor = await requireRole("agent");

  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!existing) {
    throw new Error("Ticket not found");
  }

  const cleanAssignee = assigneeId || null;

  await db.transaction(async (tx) => {
    await tx
      .update(tickets)
      .set({ assigneeId: cleanAssignee, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId));

    await tx.insert(ticketEvents).values({
      ticketId,
      actorId: actor.id,
      type: "assigned",
      fromValue: existing.assigneeId ?? "unassigned",
      toValue: cleanAssignee ?? "unassigned",
    });
  });

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/agent/tickets");
}
