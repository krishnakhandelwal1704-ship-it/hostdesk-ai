import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { maskSecrets } from "@/ai/prompts/triage";

const helpSchema = z.object({
  question: z.string().trim().min(1).max(2000),
});

function buildDetailedAnswer(rawQuestion: string): {
  answer: string;
  sources: string[];
} {
  const q = rawQuestion.toLowerCase().trim();

  if (
    q.includes("ssl") ||
    q.includes("https") ||
    q.includes("cert") ||
    q.includes("encrypt") ||
    q.includes("tls")
  ) {
    return {
      sources: ["SSL & Let's Encrypt Guide"],
      answer: [
        "Here is why **Let's Encrypt SSL** fails and how to fix it step by step:",
        "",
        "1. **Check DNS A / AAAA Records:** Your domain or subdomain must resolve to the exact IP address of your hosting server. If DNS points elsewhere or hasn't propagated yet, validation fails.",
        "2. **Ensure Port 80 Is Reachable:** Let's Encrypt HTTP-01 challenge needs port **80** open and reachable from the internet.",
        "3. **Check Proxy / CDN (e.g., Cloudflare):** If proxying traffic, verify SSL/TLS settings and make sure `.well-known/acme-challenge/` requests are not blocked or redirected to an invalid host.",
        "4. **Check CAA Records & Renewal Logs:** Restrictive DNS `CAA` records or rate limits can block issuance. Check your SSL renewal log for the exact error line.",
        "",
        "If it still fails, click **Create a support ticket** with your **domain name** and the **exact SSL error message**.",
      ].join("\n"),
    };
  }

  if (
    q.includes("502") ||
    q.includes("503") ||
    q.includes("504") ||
    q.includes("500") ||
    q.includes("gateway") ||
    q.includes("cpu") ||
    q.includes("ram") ||
    q.includes("memory") ||
    q.includes("load") ||
    q.includes("slow") ||
    q.includes("php") ||
    q.includes("wordpress")
  ) {
    return {
      sources: ["Server Performance & 502 Troubleshooting"],
      answer: [
        "Here is how to fix **502 Bad Gateway / 503 Errors** and **High CPU / RAM Load**:",
        "",
        "1. **Check RAM & CPU Usage:** High CPU load often comes from uncached traffic spikes, bot hits, or heavy PHP/WordPress/app requests. If RAM hits 100%, processes can be killed and trigger **502 Bad Gateway**.",
        "2. **Inspect Logs:** Check your web server (`nginx`/`apache`) error log and PHP-FPM / application log around the timestamp of the error.",
        "3. **Enable Caching & Check Recent Changes:** Turn on full-page/object caching and check if a recent plugin, theme, or deployment caused slow queries or worker exhaustion.",
        "4. **Restart Affected Service Safely:** Restart PHP-FPM or your app service once logs are checked.",
        "",
        "Need hands-on server help? Click **Create a support ticket** with your **domain/server name**, **error code**, and **when it started**.",
      ].join("\n"),
    };
  }

  if (
    q.includes("dns") ||
    q.includes("domain") ||
    q.includes("nameserver") ||
    q.includes("ns") ||
    q.includes("cname") ||
    q.includes("record") ||
    q.includes("propagation")
  ) {
    return {
      sources: ["DNS & Domain Configuration Guide"],
      answer: [
        "Here is how **DNS records & domain pointing** work:",
        "",
        "- **A / AAAA Record:** Maps your domain/subdomain to your server's IPv4 (`A`) or IPv6 (`AAAA`) address.",
        "- **CNAME Record:** Points an alias or subdomain (such as `www` or `staging`) to another hostname.",
        "- **MX & TXT Records:** Used for mail servers (`MX`) and domain verification, SPF, DKIM, and DMARC (`TXT`).",
        "- **Propagation Time:** DNS changes typically take **5 minutes to 24 hours** to update across resolvers.",
        "",
        "If your DNS records look right and your site still isn't loading, click **Create a support ticket** with your **domain name**.",
      ].join("\n"),
    };
  }

  if (
    q.includes("backup") ||
    q.includes("restore") ||
    q.includes("snapshot")
  ) {
    return {
      sources: ["Backups & Restore Policy"],
      answer: [
        "Here is how **Backups & Restores** work safely:",
        "",
        "- **Daily Snapshots:** Automated backups protect site files and databases.",
        "- **Choose the Right Point:** Select a backup created before the issue or unwanted edit happened.",
        "- **Overwrite Warning:** Restoring replaces current files/database state with that snapshot—always confirm before restoring.",
        "",
        "To request a restore, click **Create a support ticket** and include your **domain/site name** and **preferred backup date**.",
      ].join("\n"),
    };
  }

  if (
    q.includes("bill") ||
    q.includes("invoice") ||
    q.includes("payment") ||
    q.includes("refund") ||
    q.includes("plan") ||
    q.includes("upgrade") ||
    q.includes("charge")
  ) {
    return {
      sources: ["Billing & Account Support"],
      answer: [
        "Here is help for **Billing, Invoices, & Plan Upgrades**:",
        "",
        "- Check your invoice status and avoid retrying payments repeatedly if a transaction is already pending.",
        "- **Security Tip:** Never share passwords, API keys, private keys, or full card numbers in chat or tickets.",
        "- For duplicate charges, invoice questions, or plan upgrades, click **Create a support ticket** so our team can review your billing record.",
      ].join("\n"),
    };
  }

  return {
    sources: ["HostDesk AI Support Assistant"],
    answer: [
      `I'm **HostDesk AI Help**—here to answer your hosting and support questions clearly.`,
      "",
      `Regarding **"${rawQuestion}"**:`,
      "1. **Identify the Area:** Let me know if it's related to **SSL/HTTPS**, **DNS/Domains**, **502/Server/CPU/RAM**, **Backups/Restore**, or **Billing/Tickets**.",
      "2. **Share Key Context:** Include your domain/service name, exact error message, and when the issue started.",
      "3. **Escalate Anytime:** If you want an agent to investigate directly, click **Create a support ticket**.",
    ].join("\n"),
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = helpSchema.safeParse(body);
    const rawQ = parsed.success
      ? parsed.data.question
      : "How can I get hosting support help?";
    const safeQuestion = maskSecrets(rawQ);

    const apiKey = process.env.OPENAI_API_KEY?.trim() || "";
    const hasRealKey =
      apiKey.length > 20 &&
      !apiKey.startsWith("sk-placeholder") &&
      !apiKey.toLowerCase().includes("your_");

    if (hasRealKey) {
      try {
        const { generateText } = await import("ai");
        const { fastModel } = await import("@/ai/client");
        const { searchKnowledge } = await import("@/ai/rag");

        const kbMatches = await searchKnowledge(safeQuestion, 3).catch(
          () => []
        );
        const kbText =
          kbMatches.length > 0
            ? kbMatches.map((m) => `- ${m.title}: ${m.content}`).join("\n")
            : "";

        const aiRes = await generateText({
          model: fastModel,
          system:
            "You are HostDesk AI Customer Support Assistant for a managed web hosting platform. Answer clearly, accurately, and politely with practical steps. Never ask for passwords or secrets.",
          prompt: `${kbText ? `Knowledge Base:\n${kbText}\n\n` : ""}Question: ${safeQuestion}`,
        });

        if (aiRes.text && aiRes.text.trim().length > 0) {
          const sources = Array.from(new Set(kbMatches.map((m) => m.title)));
          return NextResponse.json({
            answer: aiRes.text.trim(),
            sources,
          });
        }
      } catch {
        // Fall through to deterministic detailed hosting answer
      }
    }

    const result = buildDetailedAnswer(safeQuestion);
    return NextResponse.json(result);
  } catch {
    const fallback = buildDetailedAnswer("How can I get hosting help?");
    return NextResponse.json(fallback);
  }
}
