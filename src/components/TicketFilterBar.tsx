"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ticketStatusValues,
  ticketPriorityValues,
  ticketCategoryValues,
} from "@/server/tickets.schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface TicketFilterBarProps {
  initialStatus?: string;
  initialPriority?: string;
  initialCategory?: string;
  initialMine?: string;
  initialQuery?: string;
}

export function TicketFilterBar({
  initialStatus = "",
  initialPriority = "",
  initialCategory = "",
  initialMine = "",
  initialQuery = "",
}: TicketFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [category, setCategory] = useState(initialCategory);
  const [mine, setMine] = useState(initialMine === "1");

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    if (category) params.set("category", category);
    if (mine) params.set("mine", "1");
    params.set("page", "1");

    startTransition(() => {
      router.push(`/agent/tickets?${params.toString()}`);
      router.refresh();
    });
  }

  function resetFilters() {
    setQ("");
    setStatus("");
    setPriority("");
    setCategory("");
    setMine(false);

    startTransition(() => {
      router.push("/agent/tickets");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={applyFilters}
      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-6"
    >
      <Input
        placeholder="Search ticket title..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="sm:col-span-2"
      />

      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="">All Statuses</option>
        {ticketStatusValues.map((s) => (
          <option key={s} value={s}>
            {s.replaceAll("_", " ")}
          </option>
        ))}
      </select>

      <select
        value={priority}
        onChange={(e) => setPriority(e.target.value)}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="">All Priorities</option>
        {ticketPriorityValues.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="">All Categories</option>
        {ticketCategoryValues.map((c) => (
          <option key={c} value={c}>
            {c.replaceAll("_", " ")}
          </option>
        ))}
      </select>

      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => setMine(e.target.checked)}
          />
          Mine
        </label>

        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={resetFilters} disabled={isPending}>
            Reset
          </Button>
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "..." : "Apply"}
          </Button>
        </div>
      </div>
    </form>
  );
}
