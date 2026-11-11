"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Square, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const QUICK_TOPICS = [
  "Why is Let's Encrypt SSL failing?",
  "How to fix 502 Bad Gateway or high CPU?",
  "How do daily backups & restore work?",
  "DNS propagation & domain pointing help",
];

interface CustomerAiHelpProps {
  onUseInTicket?: (question: string, answer: string) => void;
}

export function CustomerAiHelp({ onUseInTicket }: CustomerAiHelpProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function askAi(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setLoading(true);
    setAnswer("");
    setSources([]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/customer-help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => null);
        toast.error(err?.error || "Could not get AI help");
        setLoading(false);
        return;
      }

      const rawSources = res.headers.get("x-kb-sources");
      if (rawSources) {
        try {
          const parsed: unknown = JSON.parse(decodeURIComponent(rawSources));
          if (Array.isArray(parsed)) {
            setSources(parsed.map((s) => String(s)));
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
        setAnswer((prev) => prev + decoder.decode(value, { stream: true }));
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        toast.error("AI Help stream stopped unexpectedly");
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setLoading(false);
  }

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-slate-800" />
          <CardTitle className="text-base">AI Hosting Help</CardTitle>
        </div>
        <CardDescription>
          Ask anything about SSL, DNS, server load, WordPress/PHP errors, backups, or billing before raising a ticket.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              disabled={loading}
              onClick={() => {
                setQuestion(topic);
                void askAi(topic);
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors disabled:opacity-50"
            >
              {topic}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askAi(question);
          }}
          className="space-y-2.5"
        >
          <Textarea
            rows={3}
            placeholder="e.g., My site shows 502 Bad Gateway after plugin update—what should I check first?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={loading}
          />
          <div className="flex items-center justify-between gap-2">
            {loading ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleStop}
                className="gap-1.5"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={!question.trim()}
                className="gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask AI Help
              </Button>
            )}

            {answer && !loading && (
              onUseInTicket ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => onUseInTicket(question, answer)}
                >
                  <span>Attach to Ticket</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button asChild variant="outline" size="sm" className="gap-1">
                  <Link href="/tickets/new">
                    <span>Create Ticket</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              )
            )}
          </div>
        </form>

        {answer && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <p className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed">
              {answer}
            </p>
            {sources.length > 0 && (
              <p className="text-xs text-slate-500 border-t border-slate-200 pt-2">
                <span className="font-medium text-slate-700">KB Sources: </span>
                {sources.join(", ")}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
