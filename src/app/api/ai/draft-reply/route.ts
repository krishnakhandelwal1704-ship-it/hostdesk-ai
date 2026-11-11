import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { streamText } from "ai";
import { z } from "zod";
import { db } from "@/db";
import { tickets, comments, aiCalls, user } from "@/db/schema";
import { getOptionalUser } from "@/server/permissions";
import { smartModel } from "@/ai/client";
import { DRAFT_REPLY_SYSTEM_PROMPT } from "@/ai/prompts/draft-reply";
import { maskSecrets } from "@/ai/prompts/triage";
import { searchKnowledge } from "@/ai/rag";
import { mockHostingTools } from "@/ai/tools";
import { recordAiCall } from "@/ai/track";

const draftRequestSchema = z.object({
  ticketId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (currentUser.role !== "agent" && currentUser.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: agents and admins only" },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = draftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ticketId" }, { status: 400 });
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(aiCalls)
    .where(
      and(
        eq(aiCalls.feature, "draft_reply"),
        gte(aiCalls.createdAt, oneHourAgo)
      )
    );

  if (count >= 20) {
    return NextResponse.json(
      { error: "Hourly draft limit (20/hour) reached. Please try again later." },
      { status: 429 }
    );
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, parsed.data.ticketId))
    .limit(1);

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const ticketComments = await db
    .select({
      body: comments.body,
      isInternal: comments.isInternal,
      authorName: user.name,
      authorRole: user.role,
    })
    .from(comments)
    .innerJoin(user, eq(comments.authorId, user.id))
    .where(eq(comments.ticketId, ticket.id))
    .orderBy(asc(comments.createdAt));

  const publicConversation = ticketComments
    .filter((c) => !c.isInternal)
    .map((c) => `${c.authorName} (${c.authorRole}): ${maskSecrets(c.body)}`)
    .join("\n");

  const kbMatches = await searchKnowledge(
    `${ticket.title}\n${ticket.description}`,
    4
  ).catch(() => []);

  const sources = Array.from(new Set(kbMatches.map((m) => m.title)));
  const contextText =
    kbMatches.length > 0
      ? kbMatches
          .map((m, i) => `[Source ${i + 1}: ${m.title}]\n${m.content}`)
          .join("\n\n")
      : "No matching knowledge base documents found.";

  const userPrompt = `<context>
${contextText}
</context>

<ticket>
Customer ID: ${ticket.customerId}
Title: ${maskSecrets(ticket.title)}
Description: ${maskSecrets(ticket.description)}
Recent conversation:
${publicConversation || "No public replies yet."}
</ticket>

Draft a helpful reply for the support agent to send to the customer.`;

  const start = Date.now();
  const modelName = "gpt-4o";

  try {
    const result = streamText({
      model: smartModel,
      system: DRAFT_REPLY_SYSTEM_PROMPT,
      prompt: userPrompt,
      tools: mockHostingTools,
      onFinish: async ({ usage }) => {
        await recordAiCall({
          feature: "draft_reply",
          ticketId: ticket.id,
          model: modelName,
          inputTokens: usage?.inputTokens ?? 0,
          outputTokens: usage?.outputTokens ?? 0,
          latencyMs: Date.now() - start,
          success: true,
        });
      },
    });

    const response = result.toTextStreamResponse();
    response.headers.set(
      "x-kb-sources",
      encodeURIComponent(JSON.stringify(sources))
    );
    return response;
  } catch (err) {
    await recordAiCall({
      feature: "draft_reply",
      ticketId: ticket.id,
      model: modelName,
      latencyMs: Date.now() - start,
      success: false,
      error: err instanceof Error ? err.message : "Draft failed",
    });
    return NextResponse.json(
      { error: "Failed to generate draft reply" },
      { status: 500 }
    );
  }
}
