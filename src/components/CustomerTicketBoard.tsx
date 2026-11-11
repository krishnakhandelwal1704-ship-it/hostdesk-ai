"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  Server,
  Clock,
  CheckCircle2,
  FolderOpen,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  TicketStatus,
  TicketCategory,
  TicketPriority,
} from "@/server/tickets.schema";

export interface CustomerTicketRow {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority | null;
  category: TicketCategory | null;
  updatedAt: Date | string;
  createdAt: Date | string;
  commentCount: number;
}

const statusVariant: Record<
  TicketStatus,
  "default" | "secondary" | "outline" | "success" | "warning"
> = {
  open: "default",
  in_progress: "secondary",
  waiting_on_customer: "warning",
  resolved: "success",
  closed: "outline",
};

const STATUS_FILTERS: { label: string; value: "all" | TicketStatus }[] = [
  { label: "All", value: "all" },
  { label: "Open", value: "open" },
  { label: "In Progress", value: "in_progress" },
  { label: "Waiting On Customer", value: "waiting_on_customer" },
  { label: "Resolved", value: "resolved" },
];

const CATEGORY_FILTERS: {
  label: string;
  value: "all" | TicketCategory;
}[] = [
  { label: "All Categories", value: "all" },
  { label: "Server", value: "server_issue" },
  { label: "App / WP", value: "application" },
  { label: "SSL & DNS", value: "domain_ssl" },
  { label: "Backups", value: "backup_migration" },
  { label: "Billing", value: "billing" },
];

function formatDeterministicDate(input: Date | string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  const iso = d.toISOString();
  const datePart = iso.slice(0, 10);
  const timePart = iso.slice(11, 16);
  return `${datePart} ${timePart} UTC`;
}

export function CustomerTicketBoard({
  tickets,
}: {
  tickets: CustomerTicketRow[];
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TicketStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | TicketCategory
  >("all");

  const stats = useMemo(() => {
    const total = tickets.length;
    const open = tickets.filter((t) => t.status === "open").length;
    const active = tickets.filter(
      (t) => t.status === "in_progress" || t.status === "waiting_on_customer"
    ).length;
    const totalComments = tickets.reduce((acc, t) => acc + t.commentCount, 0);
    return { total, open, active, totalComments };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchesStatus =
        statusFilter === "all" || t.status === statusFilter;
      const matchesCategory =
        categoryFilter === "all" || t.category === categoryFilter;
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.category ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesCategory && matchesQuery;
    });
  }, [tickets, query, statusFilter, categoryFilter]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between py-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Tickets</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.total}
              </p>
            </div>
            <FolderOpen className="h-5 w-5 text-slate-500" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between py-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Open Requests</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.open}
              </p>
            </div>
            <Server className="h-5 w-5 text-slate-500" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between py-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Active / Pending
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.active}
              </p>
            </div>
            <Clock className="h-5 w-5 text-slate-500" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between py-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Thread Comments
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.totalComments}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-slate-500" />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setStatusFilter(f.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tickets..."
              className="pl-8 h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          {CATEGORY_FILTERS.map((c) => {
            const active = categoryFilter === c.value;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategoryFilter(c.value)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-slate-800 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredTickets.length === 0 ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">
              No matching tickets found
            </p>
            <p className="text-xs text-slate-500">
              Try changing the status or category filter, or create a new ticket.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map((t) => (
            <Card
              key={t.id}
              className="border-slate-200 bg-white transition-all hover:border-slate-300 hover:shadow-xs"
            >
              <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/tickets/${t.id}`}
                      className="font-semibold text-slate-900 hover:underline truncate"
                    >
                      {t.title}
                    </Link>
                    {t.category && (
                      <Badge
                        variant="outline"
                        className="text-[11px] capitalize"
                      >
                        {t.category.replaceAll("_", " ")}
                      </Badge>
                    )}
                    {t.priority && (
                      <Badge
                        variant="outline"
                        className="text-[11px] uppercase"
                      >
                        {t.priority}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-1">
                    {t.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-0.5">
                    <span>Updated {formatDeterministicDate(t.updatedAt)}</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {t.commentCount}{" "}
                      {t.commentCount === 1 ? "comment" : "comments"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Badge
                    variant={statusVariant[t.status] ?? "outline"}
                    className="capitalize"
                  >
                    {t.status.replaceAll("_", " ")}
                  </Badge>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/tickets/${t.id}`}>Open Thread</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
