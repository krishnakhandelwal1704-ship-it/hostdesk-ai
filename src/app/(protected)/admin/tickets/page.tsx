import { Suspense } from "react";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { MessageSquare, BellRing } from "lucide-react";
import { db } from "@/db";
import { comments, user } from "@/db/schema";
import { ensureAdminAccount } from "@/server/ensure-admin";
import { getAgentTickets } from "@/server/tickets";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function formatUtcShort(input: Date | string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

interface SearchParamsType {
  status?: string;
  priority?: string;
  category?: string;
  mine?: string;
  commented?: string;
  q?: string;
  page?: string;
}

async function AdminTicketsList({ sp }: { sp: SearchParamsType }) {
  await ensureAdminAccount();
  const page = Number(sp.page || "1") || 1;
  const data = await getAgentTickets({
    status: sp.status,
    priority: sp.priority,
    category: sp.category,
    mine: sp.mine === "1",
    q: sp.q,
    page,
  });

  const ticketIds = data.rows.map((r) => r.id);

  const commentMetaMap = new Map<
    string,
    {
      totalComments: number;
      userCommentsCount: number;
      latestCommentBody: string | null;
      latestAuthorName: string | null;
      latestAuthorRole: string | null;
      needsAdminReply: boolean;
    }
  >();

  if (ticketIds.length > 0) {
    const allComments = await db
      .select({
        ticketId: comments.ticketId,
        body: comments.body,
        isInternal: comments.isInternal,
        createdAt: comments.createdAt,
        authorName: user.name,
        authorRole: user.role,
      })
      .from(comments)
      .innerJoin(user, eq(comments.authorId, user.id))
      .where(inArray(comments.ticketId, ticketIds))
      .orderBy(desc(comments.createdAt));

    for (const c of allComments) {
      if (c.isInternal) continue;
      const existing = commentMetaMap.get(c.ticketId);
      const isUser = c.authorRole === "customer";

      if (!existing) {
        commentMetaMap.set(c.ticketId, {
          totalComments: 1,
          userCommentsCount: isUser ? 1 : 0,
          latestCommentBody: c.body,
          latestAuthorName: c.authorName,
          latestAuthorRole: c.authorRole,
          needsAdminReply: isUser,
        });
      } else {
        existing.totalComments += 1;
        if (isUser) existing.userCommentsCount += 1;
      }
    }
  }

  const visibleRows =
    sp.commented === "1"
      ? data.rows.filter((r) => (commentMetaMap.get(r.id)?.userCommentsCount ?? 0) > 0)
      : data.rows;

  return (
    <div className="space-y-4">
      <form
        method="GET"
        className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-7"
      >
        <input
          type="text"
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search ticket subject..."
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 lg:col-span-2"
        />

        <select
          name="status"
          defaultValue={sp.status ?? ""}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_on_customer">Waiting On Customer</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          name="priority"
          defaultValue={sp.priority ?? ""}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          name="category"
          defaultValue={sp.category ?? ""}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
        >
          <option value="">All Categories</option>
          <option value="server_issue">Server Issue</option>
          <option value="application">Application</option>
          <option value="domain_ssl">Domain & SSL</option>
          <option value="backup_migration">Backup & Migration</option>
          <option value="billing">Billing</option>
        </select>

        <label className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            name="commented"
            value="1"
            defaultChecked={sp.commented === "1"}
            className="rounded border-slate-300"
          />
          <span>Has User Comments</span>
        </label>

        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" className="w-full text-xs">
            Filter
          </Button>
          <Button
            asChild
            type="button"
            variant="outline"
            size="sm"
            className="text-xs"
          >
            <Link href="/admin/tickets">Reset</Link>
          </Button>
        </div>
      </form>

      {visibleRows.length === 0 ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No tickets match the selected filters.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleRows.map((t) => {
            const meta = commentMetaMap.get(t.id);
            const hasNewUserComment = Boolean(meta?.needsAdminReply);
            const totalComments = meta?.totalComments ?? 0;

            return (
              <Card
                key={t.id}
                className={
                  hasNewUserComment
                    ? "border-sky-300 bg-sky-50/30 hover:border-sky-400 transition-colors"
                    : "border-slate-200 bg-white hover:border-slate-300 transition-colors"
                }
              >
                <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/tickets/${t.id}`}
                        className="font-semibold text-slate-900 hover:underline truncate"
                      >
                        {t.title}
                      </Link>
                      {hasNewUserComment && (
                        <Badge className="bg-sky-700 text-white text-[11px] inline-flex items-center gap-1">
                          <BellRing className="h-3 w-3" />
                          New User Comment • Reply Needed
                        </Badge>
                      )}
                      {t.category && (
                        <Badge
                          variant="outline"
                          className="capitalize text-[11px]"
                        >
                          {t.category.replaceAll("_", " ")}
                        </Badge>
                      )}
                      {t.priority && (
                        <Badge
                          variant="outline"
                          className="uppercase text-[11px]"
                        >
                          {t.priority}
                        </Badge>
                      )}
                    </div>

                    {meta?.latestCommentBody ? (
                      <div className="rounded-md border border-slate-200/80 bg-white px-3 py-1.5 text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">
                          Latest ({meta.latestAuthorName}
                          {meta.latestAuthorRole === "customer"
                            ? " • User"
                            : " • Admin"}
                          ):{" "}
                        </span>
                        <span className="line-clamp-1 inline">
                          {meta.latestCommentBody.replace(/^↳\s*/, "")}
                        </span>
                      </div>
                    ) : (
                      t.aiSummary && (
                        <p className="text-xs text-slate-600 line-clamp-1">
                          AI Summary: {t.aiSummary}
                        </p>
                      )
                    )}

                    <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-500">
                      <span>User: {t.customerName}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {totalComments}{" "}
                        {totalComments === 1 ? "comment" : "comments"}
                      </span>
                      <span>Updated {formatUtcShort(t.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <Badge variant="secondary" className="capitalize">
                      {t.status.replaceAll("_", " ")}
                    </Badge>
                    <Button asChild size="sm">
                      <Link href={`/admin/tickets/${t.id}`}>
                        {hasNewUserComment ? "View & Reply" : "Open & Reply"}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsType>;
}) {
  const sp = await searchParams;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            All Tickets Queue
          </h1>
          <p className="text-sm text-slate-600">
            See which tickets have new user comments, inspect full threads, and reply directly.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin">Admin Overview</Link>
        </Button>
      </div>

      <Suspense
        fallback={
          <div className="space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 rounded-xl border border-slate-200 bg-white animate-pulse"
              />
            ))}
          </div>
        }
      >
        <AdminTicketsList sp={sp} />
      </Suspense>
    </div>
  );
}
