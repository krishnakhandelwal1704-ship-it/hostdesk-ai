import { NextResponse } from "next/server";

const SUPPORT_EMAIL = "support@hostdesk.local";

function isPersonalOrBillingQuery(text: string): boolean {
  const q = text.toLowerCase();
  return [
    "refund",
    "invoice",
    "bill",
    "billing",
    "charged",
    "payment",
    "my account",
    "account access",
    "my password",
    "my server",
    "my domain",
    "my ticket",
    "mera account",
    "mera bill",
    "mera invoice",
    "refund chahiye",
    "paise wapas",
  ].some((kw) => q.includes(kw));
}

function getMailCompanyMessage(lang: string): string {
  if (lang === "Hindi") {
    return `यह आपके व्यक्तिगत अकाउंट, रिफंड या इनवॉइस/बिलिंग से जुड़ा सवाल है। कृपया कंपनी या वेबसाइट की सपोर्ट टीम को ईमेल करें (${SUPPORT_EMAIL}) या '+ Create Ticket' के माध्यम से संपर्क करें।`;
  }
  if (lang === "Hinglish") {
    return `Ye aapke personal account, refund, ya invoice/billing se juda sawal hai. Kripya company ya website ko mail karein (${SUPPORT_EMAIL}) ya '+ Create Ticket' par click karke team se sampark karein.`;
  }
  return `This is related to your personal account, refund, or invoice/billing. Please mail the company or website support team at ${SUPPORT_EMAIL} or click '+ Create Ticket' for help.`;
}

async function fetchOpenAIReply(
  history: Array<{ role: "user" | "assistant"; content: string }>,
  selectedLanguage: string
): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content: `You are a helpful, knowledgeable AI assistant inside HostDesk. Answer EVERY general, educational, coding, science, history, math, life, or technical question directly, clearly, and thoroughly in "${selectedLanguage}". Never refuse general questions or push human support tickets for general knowledge questions. Only if the user specifically asks about their personal account, refund, or invoice/billing, tell them to mail ${SUPPORT_EMAIL}.`,
          },
          ...history,
        ],
      }),
    });

    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function fetchPublicLlmReply(
  question: string,
  selectedLanguage: string
): Promise<string | null> {
  try {
    const response = await fetch("https://text.pollinations.ai/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content: `You are a helpful AI assistant. Answer the user's question clearly, accurately, and concisely in ${selectedLanguage}.`,
          },
          { role: "user", content: question },
        ],
        model: "openai",
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) return null;
    const text = (await response.text()).trim();
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

async function fetchWikipediaSummary(question: string): Promise<string | null> {
  try {
    const cleaned = question
      .replace(/^(what is|what are|who is|who was|explain|define|tell me about)\s+/i, "")
      .replace(/[?!.]+$/g, "")
      .trim();
    if (!cleaned) return null;

    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleaned
    )}&format=json&origin=*`;
    const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(6000) });
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const topTitle = searchData?.query?.search?.[0]?.title;
    if (!topTitle) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topTitle
    )}`;
    const sumRes = await fetch(summaryUrl, { signal: AbortSignal.timeout(6000) });
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    return typeof sumData?.extract === "string" && sumData.extract.trim()
      ? sumData.extract.trim()
      : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let selectedLanguage = "English";

  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body?.language === "string" && body.language.trim()) {
      selectedLanguage = body.language.trim();
    }

    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const lastMessage =
      typeof body?.message === "string"
        ? body.message
        : messages.length > 0
        ? String(messages[messages.length - 1]?.content ?? "")
        : "";

    const trimmed = lastMessage.trim();
    if (!trimmed) {
      return NextResponse.json({
        reply: "Ask me any general or technical question!",
        isPersonal: false,
      });
    }

    if (isPersonalOrBillingQuery(trimmed)) {
      return NextResponse.json({
        reply: getMailCompanyMessage(selectedLanguage),
        isPersonal: true,
      });
    }

    const history =
      messages.length > 0
        ? messages.slice(-10).map((m: { role?: string; content?: string }) => ({
            role:
              m.role === "assistant"
                ? ("assistant" as const)
                : ("user" as const),
            content: String(m.content ?? ""),
          }))
        : [{ role: "user" as const, content: trimmed }];

    const reply =
      (await fetchOpenAIReply(history, selectedLanguage)) ||
      (await fetchPublicLlmReply(trimmed, selectedLanguage)) ||
      (await fetchWikipediaSummary(trimmed)) ||
      "I could not reach the AI service right now. Please check your internet connection or API key and try again.";

    return NextResponse.json({
      reply,
      isPersonal: false,
    });
  } catch {
    return NextResponse.json({
      reply: "Something went wrong while generating the answer. Please try again.",
      isPersonal: false,
    });
  }
}
