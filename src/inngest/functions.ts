import { eq } from "drizzle-orm";
import { generateObject } from "ai";
import { inngest } from "./client";
import { db } from "@/db";
import { tickets, kbDocuments } from "@/db/schema";
import { fastModel } from "@/ai/client";
import { ticketTriageSchema } from "@/ai/schemas";
import {
  TRIAGE_SYSTEM_PROMPT,
  buildTriageUserPrompt,
} from "@/ai/prompts/triage";
import { recordAiCall } from "@/ai/track";
import { embedChunksForDocument } from "@/ai/rag";

export const triageTicket = inngest.createFunction(
  {
    id: "triage-ticket",
    retries: 3,
    triggers: [{ event: "ticket/created" }],
  },
  async ({ event }: { event: { data: { ticketId?: string } } }) => {
    const ticketId = String(event.data?.ticketId ?? "");
    if (!ticketId) {
      return { skipped: true, reason: "Missing ticketId" };
    }

    const [ticket] = await db
      .select()
      .from(tickets)
      .where(eq(tickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      return { skipped: true, reason: "Ticket not found" };
    }

    const start = Date.now();
    const modelName = "gpt-4o-mini";

    try {
      const result = await generateObject({
        model: fastModel,
        schema: ticketTriageSchema,
        system: TRIAGE_SYSTEM_PROMPT,
        prompt: buildTriageUserPrompt(ticket.title, ticket.description),
      });

      await recordAiCall({
        feature: "classify",
        ticketId: ticket.id,
        model: modelName,
        inputTokens: result.usage?.inputTokens ?? 0,
        outputTokens: result.usage?.outputTokens ?? 0,
        latencyMs: Date.now() - start,
        success: true,
      });

      await db
        .update(tickets)
        .set({
          aiSummary: result.object.summary,
          aiSuggestedCategory: result.object.category,
          aiSuggestedPriority: result.object.priority,
          aiSentiment: result.object.sentiment,
          aiStatus: "done",
          updatedAt: new Date(),
        })
        .where(eq(tickets.id, ticket.id));

      return { ok: true, ticketId: ticket.id };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown AI triage error";

      await recordAiCall({
        feature: "classify",
        ticketId: ticket.id,
        model: modelName,
        latencyMs: Date.now() - start,
        success: false,
        error: message,
      });

      await db
        .update(tickets)
        .set({
          aiStatus: "failed",
          updatedAt: new Date(),
        })
        .where(eq(tickets.id, ticket.id));

      throw err;
    }
  }
);

export const ingestDocument = inngest.createFunction(
  {
    id: "ingest-kb-document",
    retries: 2,
    triggers: [{ event: "kb/uploaded" }],
  },
  async ({ event }: { event: { data: { documentId?: string } } }) => {
    const documentId = String(event.data?.documentId ?? "");
    if (!documentId) {
      return { skipped: true, reason: "Missing documentId" };
    }

    const [doc] = await db
      .select()
      .from(kbDocuments)
      .where(eq(kbDocuments.id, documentId))
      .limit(1);

    if (!doc) {
      return { skipped: true };
    }

    try {
      const chunkCount = await embedChunksForDocument(doc.id, doc.content);
      await db
        .update(kbDocuments)
        .set({ status: "ready", updatedAt: new Date() })
        .where(eq(kbDocuments.id, doc.id));

      return { ok: true, documentId: doc.id, chunkCount };
    } catch (err) {
      await db
        .update(kbDocuments)
        .set({ status: "failed", updatedAt: new Date() })
        .where(eq(kbDocuments.id, doc.id));
      throw err;
    }
  }
);
