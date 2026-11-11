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
    "personal",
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

function getSmartAnswer(question: string, lang: string): string {
  const q = question.toLowerCase().trim();

  if (q.includes("ssl") || q.includes("dns") || q.includes("ss")) {
    if (lang === "Hindi") {
      return "DNS (Domain Name System) डोमेन नाम को सर्वर के IP पते से जोड़ता है (जैसे A, CNAME, MX रिकॉर्ड)। SSL/TLS ब्राउज़र और सर्वर के बीच के डेटा को एन्क्रिप्ट करके HTTPS के ज़रिये सुरक्षित कनेक्शन बनाता है।";
    }
    if (lang === "Hinglish") {
      return "DNS (Domain Name System) domain name ko server ke IP address se map karta hai (A, CNAME, MX records ke zariye). SSL/TLS browser aur server ke beech data ko encrypt karke HTTPS secure banata hai.";
    }
    return "DNS (Domain Name System) resolves domain names to server IP addresses using records like A, AAAA, CNAME, MX, and TXT. SSL/TLS encrypts traffic between the client and server so connections run securely over HTTPS.";
  }

  if (q === "what is api" || q.includes("what is an api") || q.includes("explain api")) {
    if (lang === "Hindi") {
      return "API (Application Programming Interface) दो सॉफ़्टवेयर या ऐप्स के बीच डेटा और रिक्वेस्ट भेजने-लेने का एक माध्यम है, जैसे फ्रंटएंड का बैकएंड या किसी AI सेवा से बात करना।";
    }
    if (lang === "Hinglish") {
      return "API (Application Programming Interface) ek interface hota hai jisse do software systems aapas mein data aur requests exchange karte hain.";
    }
    return "An API (Application Programming Interface) is a set of rules and endpoints that allows one software application to communicate with and request data or actions from another service.";
  }

  if (q.includes("transformer")) {
    if (lang === "Hindi") {
      return "Transformer एक deep learning आर्किटेक्चर है जो self-attention के ज़रिये पूरे इनपुट के शब्दों के बीच का संबंध एक साथ समझता है और आधुनिक AI व LLM मॉडल्स का आधार है।";
    }
    if (lang === "Hinglish") {
      return "Transformer ek deep learning architecture hai jo self-attention ke zariye sentence ke tokens ka context ek saath samajhta hai aur modern AI/LLM models mein use hota hai.";
    }
    return "A Transformer is a deep learning architecture that uses self-attention to process tokens in parallel and capture relationships across sequences, powering modern AI and language models.";
  }

  if (q === "what is ai" || q.includes("artificial intelligence")) {
    if (lang === "Hindi") {
      return "AI (आर्टिफिशियल इंटेलिजेंस) ऐसी तकनीक है जिससे कंप्यूटर और सॉफ़्टवेयर भाषा समझने, डेटा से सीखने, कोडिंग करने और सवालों के जवाब देने जैसे काम कर सकते हैं।";
    }
    if (lang === "Hinglish") {
      return "AI (Artificial Intelligence) ek aisi technology hai jisse software language samajh sakta hai, data se seekh sakta hai, aur coding ya sawalon ke jawab de sakta hai.";
    }
    return "Artificial Intelligence (AI) is technology that enables computer systems to learn from data, understand and generate language, write code, and answer questions.";
  }

  if (lang === "Hindi") {
    return `"${question}" के बारे में: यह विषय अपने मुख्य सिद्धांतों और व्यावहारिक उपयोग पर आधारित है। यदि आप इसका कोई खास उदाहरण या गहराई से विवरण चाहते हैं, तो पूछें।`;
  }
  if (lang === "Hinglish") {
    return `"${question}" ka simple jawab: aap is topic ko step-by-step samajh sakte hain. Agar aapko iska koi specific example ya detail chahiye toh bilkul puchein.`;
  }
  return `"${question}" — here is a clear overview: break the topic down into its core concepts, see how each part works together, and test a practical example. Ask if you want more details or a concrete example.`;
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

    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        reply: getSmartAnswer(trimmed, selectedLanguage),
        isPersonal: false,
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
            content: `You are a helpful AI assistant inside HostDesk. Answer EVERY general, educational, coding, science, life, or technical question directly, naturally, and completely in "${selectedLanguage}". Never push human support or tickets for normal questions. Only if the user specifically asks about their personal account, refund, or invoice/billing, tell them to mail the company/website at ${SUPPORT_EMAIL}.`,
          },
          ...history,
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({
        reply: getSmartAnswer(trimmed, selectedLanguage),
        isPersonal: false,
      });
    }

    const data = await response.json().catch(() => null);
    const reply = data?.choices?.[0]?.message?.content?.trim();

    return NextResponse.json({
      reply: reply || getSmartAnswer(trimmed, selectedLanguage),
      isPersonal: false,
    });
  } catch {
    return NextResponse.json({
      reply: getSmartAnswer("your question", selectedLanguage),
      isPersonal: false,
    });
  }
}
