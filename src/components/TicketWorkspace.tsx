"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownRight, ShieldCheck, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { addComment } from "@/server/comments";
import {
  changeStatus,
  changePriority,
  changeCategory,
  assignTicket,
} from "@/server/tickets";
import { acceptAiSuggestions, retryAiTriage } from "@/server/ai-actions";
import {
  ALLOWED_STATUS_TRANSITIONS,
  ticketPriorityValues,
  ticketCategoryValues,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "@/server/tickets.schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface CommentItem {
  id: string;
  body: string;
  isInternal: boolean;
  aiAssisted?: boolean;
  createdAt: Date;
  authorName: string;
  authorRole: string;
}

interface EventItem {
  id: string;
  type: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: Date;
  actorName: string | null;
}

interface TicketWorkspaceProps {
  role: "customer" | "agent" | "admin";
  ticket: {
    id: string;
    title: string;
    description: string;
    status: TicketStatus;
    priority?: TicketPriority | null;
    category?: TicketCategory | null;
    assigneeId?: string | null;
    aiSummary?: string | null;
    aiSuggestedCategory?: TicketCategory | null;
    aiSuggestedPriority?: TicketPriority | null;
    aiSentiment?: string | null;
    aiStatus?: "pending" | "done" | "failed";
    createdAt: Date;
  };
  comments: CommentItem[];
  events: EventItem[];
  agents: { id: string; name: string; role: string }[];
}

function formatUtc(input: Date | string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

export function TicketWorkspace({
  role,
  ticket,
  comments,
  events,
  agents,
}: TicketWorkspaceProps) {
  const router = useRouter();
  const isStaff = role === "agent" || role === "admin";

  const [adminReply, setAdminReply] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [aiAssisted, setAiAssisted] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [sources, setSources] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [savingComment, setSavingComment] = useState(false);

  const nextStatuses: TicketStatus[] =
    ALLOWED_STATUS_TRANSITIONS[ticket.status] ?? [];

  async function handleAdminReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isStaff || !adminReply.trim()) return;

    setSendingReply(true);
    try {
      const res = await addComment({
        ticketId: ticket.id,
        body: adminReply.trim(),
        isInternal,
        aiAssisted,
      });

      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(isInternal ? "Internal note saved" : "Admin reply sent");
        setAdminReply("");
        setIsInternal(false);
        setAiAssisted(false);
        setSources([]);
        router.refresh();
      }
    } catch {
      toast.error("Failed to send reply");
    } finally {
      setSendingReply(false);
    }
  }

  async function handleUserCommentOnComment(
    e: React.FormEvent,
    targetComment: CommentItem
  ) {
    e.preventDefault();
    if (!commentText.trim()) return;

    const prefix = isStaff
      ? `Admin reply to ${targetComment.authorName}: `
      : `Comment on ${targetComment.authorName}'s comment: `;
    const snippet = `"${targetComment.body.slice(0, 90)}${
      targetComment.body.length > 90 ? "..." : ""
    }"`;
    const formattedBody = `↳ ${prefix}${snippet}\n\n${commentText.trim()}`;

    setSavingComment(true);
    try {
      const res = await addComment({
        ticketId: ticket.id,
        body: formattedBody,
        isInternal: false,
        aiAssisted: false,
      });

      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(isStaff ? "Reply posted to user" : "Comment saved");
        setCommentText("");
        setReplyingToId(null);
        router.refresh();
      }
    } catch {
      toast.error("Failed to save comment");
    } finally {
      setSavingComment(false);
    }
  }

  async function handleDraftWithAi() {
    setStreaming(true);
    setAiAssisted(true);
    setSources([]);
    setAdminReply("");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/draft-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: ticket.id }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => null);
        toast.error(errData?.error || "Could not generate AI draft");
        setStreaming(false);
        return;
      }

      const rawSources = res.headers.get("x-kb-sources");
      if (rawSources) {
        try {
          const parsedSources: unknown = JSON.parse(
            decodeURIComponent(rawSources)
          );
          if (Array.isArray(parsedSources)) {
            setSources(parsedSources.map((item) => String(item)));
          }
        } catch {
          // ignore
        }
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setAdminReply((prev) => prev + chunk);
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        toast.error("Streaming draft interrupted");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function handleStopStream() {
    abortRef.current?.abort();
    setStreaming(false);
  }

  async function handleAcceptAi() {
    try {
      await acceptAiSuggestions(ticket.id);
      toast.success("AI suggestions applied");
      router.refresh();
    } catch {
      toast.error("Failed to apply AI suggestions");
    }
  }

  async function handleRetryAi() {
    try {
      await retryAiTriage(ticket.id);
      toast.success("AI triage queued again");
      router.refresh();
    } catch {
      toast.error("Failed to retry AI triage");
    }
  }

  async function handleStatusChange(newStatus: TicketStatus) {
    try {
      await changeStatus(ticket.id, newStatus);
      toast.success(`Status updated to ${newStatus.replaceAll("_", " ")}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function handlePriorityChange(val: string) {
    if (!val) return;
    try {
      await changePriority(ticket.id, val as TicketPriority);
      toast.success("Priority updated");
      router.refresh();
    } catch {
      toast.error("Failed to update priority");
    }
  }

  async function handleCategoryChange(val: string) {
    if (!val) return;
    try {
      await changeCategory(ticket.id, val as TicketCategory);
      toast.success("Category updated");
      router.refresh();
    } catch {
      toast.error("Failed to update category");
    }
  }

  async function handleAssignChange(val: string) {
    try {
      await assignTicket(ticket.id, val || null);
      toast.success("Assignee updated");
      router.refresh();
    } catch {
      toast.error("Failed to update assignee");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="text-xl text-slate-900">
                  {ticket.title}
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1">
                  Created {formatUtc(ticket.createdAt)}
                </p>
              </div>
              <Badge className="capitalize">
                {ticket.status.replaceAll("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 leading-relaxed">
              {ticket.description}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Comments & Discussion ({comments.length})
            </h2>
            {ticket.status !== "closed" && (
              <span className="text-xs text-slate-500">
                {isStaff
                  ? "Click 'Reply to user' under any comment to respond directly"
                  : "Click 'Comment on this' under any comment to add a follow-up"}
              </span>
            )}
          </div>

          {comments.length === 0 ? (
            <Card className="border-slate-200 bg-white">
              <CardContent className="py-6 text-sm text-slate-500">
                No comments yet.
              </CardContent>
            </Card>
          ) : (
            comments.map((c) => {
              const isNestedComment = c.body.startsWith("↳ ");
              const isReplyingHere = replyingToId === c.id;
              const isAuthorStaff =
                c.authorRole === "admin" || c.authorRole === "agent";

              return (
                <Card
                  key={c.id}
                  className={
                    c.isInternal
                      ? "border-amber-300 bg-amber-50/70"
                      : isAuthorStaff
                      ? "border-sky-200 bg-sky-50/40"
                      : isNestedComment
                      ? "ml-4 sm:ml-7 border-slate-200 bg-slate-50/80"
                      : "border-slate-200 bg-white"
                  }
                >
                  <CardContent className="pt-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {isNestedComment && (
                          <CornerDownRight className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span className="font-semibold text-slate-900">
                          {c.authorName}
                        </span>
                        <Badge
                          variant={isAuthorStaff ? "default" : "outline"}
                          className="capitalize text-[10px]"
                        >
                          {isAuthorStaff ? "Admin Reply" : c.authorRole}
                        </Badge>
                        {c.isInternal && (
                          <Badge variant="warning">Internal Note</Badge>
                        )}
                        {isStaff && c.aiAssisted && (
                          <Badge variant="secondary">AI Assisted</Badge>
                        )}
                      </div>
                      <span className="text-slate-500">
                        {formatUtc(c.createdAt)}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed">
                      {c.body}
                    </p>

                    {!c.isInternal && ticket.status !== "closed" && (
                      <div className="pt-1">
                        {isReplyingHere ? (
                          <form
                            onSubmit={(e) => handleUserCommentOnComment(e, c)}
                            className="mt-2 rounded-lg border border-slate-200 bg-white p-3 space-y-2.5"
                          >
                            <p className="text-xs font-medium text-slate-700">
                              {isStaff
                                ? `Replying to ${c.authorName}`
                                : `Commenting on ${c.authorName}'s comment`}
                            </p>
                            <Textarea
                              rows={3}
                              placeholder={
                                isStaff
                                  ? "Write your reply to this user..."
                                  : "Write your comment..."
                              }
                              value={commentText}
                              onChange={(e) => setCommentText(e.target.value)}
                              disabled={savingComment}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={savingComment}
                                onClick={() => {
                                  setReplyingToId(null);
                                  setCommentText("");
                                }}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                disabled={savingComment || !commentText.trim()}
                              >
                                {savingComment
                                  ? "Saving..."
                                  : isStaff
                                  ? "Send Reply to User"
                                  : "Post Comment"}
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingToId(c.id);
                              setCommentText("");
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            <span>
                              {isStaff ? "Reply to user" : "Comment on this"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {isStaff && ticket.status !== "closed" && (
          <Card className="border-slate-300 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-slate-800" />
                <CardTitle className="text-base">
                  Admin / Support Reply
                </CardTitle>
              </div>
              <div className="flex items-center gap-2">
                {streaming ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleStopStream}
                  >
                    Stop
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDraftWithAi}
                  >
                    Draft reply with AI
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdminReplySubmit} className="space-y-3">
                <Textarea
                  rows={5}
                  placeholder={
                    isInternal
                      ? "Write an internal note visible only to admin & agents..."
                      : "Write an official admin/support reply to the user..."
                  }
                  value={adminReply}
                  onChange={(e) => setAdminReply(e.target.value)}
                />

                {sources.length > 0 && (
                  <div className="rounded-md bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      Sources used:{" "}
                    </span>
                    {sources.join(", ")}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Internal note (hidden from customer)
                  </label>

                  <Button
                    type="submit"
                    disabled={sendingReply || streaming || !adminReply.trim()}
                  >
                    {sendingReply
                      ? "Sending..."
                      : isInternal
                      ? "Save Internal Note"
                      : "Send Admin Reply"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      {isStaff && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">AI Triage Helper</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {ticket.aiStatus === "failed" ? (
                <div className="space-y-2">
                  <p className="text-xs text-red-600">
                    Summary not available (AI failed).
                  </p>
                  <Button size="sm" variant="outline" onClick={handleRetryAi}>
                    Retry AI
                  </Button>
                </div>
              ) : (
                <>
                  <div>
                    <span className="text-xs font-medium text-slate-500">
                      Summary
                    </span>
                    <p className="text-slate-800">
                      {ticket.aiSummary || "Summary not available yet."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline">
                      Category: {ticket.aiSuggestedCategory || "—"}
                    </Badge>
                    <Badge variant="outline">
                      Priority: {ticket.aiSuggestedPriority || "—"}
                    </Badge>
                    <Badge variant="outline">
                      Sentiment: {ticket.aiSentiment || "—"}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleAcceptAi}>
                      Accept Suggestions
                    </Button>
                    <Button size="sm" variant="ghost" onClick={handleRetryAi}>
                      Retry AI
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ticket Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-1.5">
                <span className="font-medium text-slate-700">Move Status</span>
                {nextStatuses.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Ticket is closed (final state).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {nextStatuses.map((st: TicketStatus) => (
                      <Button
                        key={st}
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(st)}
                        className="capitalize"
                      >
                        → {st.replaceAll("_", " ")}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Priority</label>
                <select
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={ticket.priority ?? ""}
                  onChange={(e) => handlePriorityChange(e.target.value)}
                >
                  <option value="">Unset</option>
                  {ticketPriorityValues.map((p) => (
                    <option key={p} value={p}>
                      {p.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Category</label>
                <select
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={ticket.category ?? ""}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                >
                  <option value="">Unset</option>
                  {ticketCategoryValues.map((c) => (
                    <option key={c} value={c}>
                      {c.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Assignee</label>
                <select
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={ticket.assigneeId ?? ""}
                  onChange={(e) => handleAssignChange(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity Log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {events.map((ev) => (
                <div key={ev.id} className="border-b border-slate-100 pb-2">
                  <p className="text-slate-800">
                    <span className="font-medium">
                      {ev.actorName || "System"}
                    </span>{" "}
                    — {ev.type.replaceAll("_", " ")}
                    {ev.fromValue ? ` (${ev.fromValue} → ${ev.toValue})` : ""}
                  </p>
                  <p className="text-slate-400">
                    {formatUtc(ev.createdAt)}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
