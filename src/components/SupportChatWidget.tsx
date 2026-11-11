"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Globe,
  Mail,
  ArrowLeft,
  Trash2,
  HelpCircle,
  Cpu,
  ChevronRight,
  MessagesSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  isPersonal?: boolean;
}

const STORAGE_KEY = "hostdesk_ai_chat_history_v1";

const LANGUAGES = [
  { code: "English", label: "English" },
  { code: "Hindi", label: "हिंदी (Hindi)" },
  { code: "Hinglish", label: "Hinglish" },
  { code: "Bengali", label: "বাংলা (Bengali)" },
  { code: "Tamil", label: "தமிழ் (Tamil)" },
  { code: "Telugu", label: "తెలుగు (Telugu)" },
  { code: "Marathi", label: "मराठी (Marathi)" },
  { code: "Gujarati", label: "ગુજરાતી (Gujarati)" },
  { code: "Punjabi", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { code: "Spanish", label: "Español (Spanish)" },
  { code: "French", label: "Français (French)" },
  { code: "Arabic", label: "العربية (Arabic)" },
];

const GENERAL_STARTERS = [
  { title: "What is an API?", prompt: "What is API?" },
  { title: "What is AI & how does it work?", prompt: "What is AI?" },
  { title: "What is a Transformer?", prompt: "What is transformer?" },
];

const TECHNICAL_STARTERS = [
  { title: "What is SSL & DNS?", prompt: "What is SSL and DNS?" },
  { title: "How to debug a 502 error?", prompt: "How does a 502 error happen?" },
  {
    title: "How to optimize server performance?",
    prompt: "How to improve server performance?",
  },
];

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("English");
  const [mode, setMode] = useState<"menu" | "general" | "technical">("menu");
  const [showOptions, setShowOptions] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!showOptions) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, loading, showOptions]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setShowOptions(false);
    const nextMessages: ChatMsg[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          messages: nextMessages,
          language,
          mode,
        }),
      });

      const data = res.ok ? await res.json().catch(() => null) : null;
      const replyText = data?.reply
        ? String(data.reply)
        : "Could not load reply right now. Please try again.";
      const isPersonal = Boolean(data?.isPersonal);

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: replyText, isPersonal },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Network error. Please try asking again.",
          isPersonal: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  function handleBackToOptions() {
    setMode("menu");
    setShowOptions(true);
    setInput("");
  }

  function handleDeleteHistory() {
    setMessages([]);
    setMode("menu");
    setShowOptions(true);
    setInput("");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[345px] sm:w-[395px] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-slate-900 px-4 py-3 text-white space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {!showOptions && (
                  <button
                    type="button"
                    onClick={handleBackToOptions}
                    title="Back to options"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 hover:text-white shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Back to Options</span>
                  </button>
                )}
                {showOptions && mode !== "menu" && (
                  <button
                    type="button"
                    onClick={() => setMode("menu")}
                    title="Back"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 hover:text-white shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Back</span>
                  </button>
                )}
                <Sparkles className="h-4 w-4 text-sky-300 shrink-0" />
                <span className="text-sm font-semibold truncate">
                  AI Chat
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDeleteHistory}
                  title="Delete chat history"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-950 hover:text-rose-200 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete History</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close chat"
                  className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/90 px-2.5 py-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                <Globe className="h-3.5 w-3.5 text-sky-300" />
                <span>Language:</span>
              </span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label="Select chat language"
                className="rounded bg-slate-900 px-2 py-0.5 text-xs font-medium text-white border border-slate-700 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-80 overflow-y-auto p-3.5 space-y-3 bg-slate-50">
            {showOptions && mode === "menu" ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <p className="text-sm font-semibold text-slate-900">
                    Hi there 👋 How can we help?
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Choose General or Technical below, or type any question directly.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMode("general");
                    setShowOptions(true);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left hover:border-slate-300 hover:bg-slate-100/70 transition-colors shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className="h-4 w-4 text-slate-700" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        General Questions
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Any general topic or explanation
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("technical");
                    setShowOptions(true);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left hover:border-slate-300 hover:bg-slate-100/70 transition-colors shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Cpu className="h-4 w-4 text-slate-700" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Technical Questions
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Hosting, DNS, SSL, servers, code
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOptions(false)}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  >
                    <MessagesSquare className="h-3.5 w-3.5" />
                    <span>Resume Current Chat ({messages.length} messages)</span>
                  </button>
                )}
              </div>
            ) : showOptions && mode !== "menu" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    {mode === "general"
                      ? "General Questions"
                      : "Technical Questions"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMode("menu")}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>All Options</span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden shadow-2xs">
                  {(mode === "general"
                    ? GENERAL_STARTERS
                    : TECHNICAL_STARTERS
                  ).map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => void sendQuestion(item.prompt)}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <span>{item.title}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === "user"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-800 shadow-2xs"
                      }`}
                    >
                      {m.content}
                      {m.role === "assistant" && m.isPersonal && (
                        <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
                          <a
                            href="mailto:support@hostdesk.local"
                            className="inline-flex items-center gap-1 font-medium text-slate-900 underline"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Mail Company</span>
                          </a>
                          <Link
                            href="/tickets/new"
                            onClick={() => setOpen(false)}
                            className="font-medium text-slate-700 underline"
                          >
                            + Create Ticket
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {!loading && (
                  <div className="pt-1 flex items-center justify-start">
                    <button
                      type="button"
                      onClick={handleBackToOptions}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-100 cursor-pointer shadow-2xs"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Back to Options</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {loading && (
              <div className="text-xs text-slate-500 px-1">Thinking...</div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Type anything (${language})...`}
              className="h-9 text-xs"
              disabled={loading}
            />
            <Button
              type="submit"
              size="sm"
              disabled={loading || !input.trim()}
              className="h-9 px-3"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg hover:bg-slate-800 transition-transform hover:scale-105 cursor-pointer"
          aria-label="Open AI Chat"
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
