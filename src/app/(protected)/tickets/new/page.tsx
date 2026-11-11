"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { CustomerAiHelp } from "@/components/CustomerAiHelp";

export default function NewTicketPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleAttachFromAi(question: string, aiAnswer: string) {
    if (!title.trim()) {
      setTitle(question.slice(0, 100));
    }
    const addition = `\n\n--- AI Help Notes ---\nQuestion: ${question}\nSummary:\n${aiAnswer.slice(0, 600)}`;
    setDescription((prev) => (prev ? `${prev}${addition}` : `${question}${addition}`));
    toast.success("AI Help details added to ticket form");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 5) {
      setError("Title must be at least 5 characters.");
      return;
    }
    if (description.trim().length < 20) {
      setError("Description must be at least 20 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Could not create ticket.";
        setError(msg);
        toast.error(msg);
        setSubmitting(false);
        return;
      }

      toast.success("Ticket created!");
      router.push(`/tickets/${data.ticketId}`);
      router.refresh();
    } catch {
      setError("Network error while creating ticket.");
      toast.error("Network error while creating ticket.");
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-xl">Create Support Ticket</CardTitle>
            <CardDescription>
              Describe your server, domain, SSL certificate, backup, or billing issue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="title">Subject / Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., 502 Bad Gateway on production site"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Details</Label>
                <Textarea
                  id="description"
                  rows={6}
                  placeholder="Include domain name, error messages, when it started, and steps tried..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating Ticket..." : "Submit Ticket"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                  disabled={submitting}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-5">
        <CustomerAiHelp onUseInTicket={handleAttachFromAi} />
      </div>
    </div>
  );
}
