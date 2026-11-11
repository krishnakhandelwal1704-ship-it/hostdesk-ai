import { sql } from "drizzle-orm";
import { embed, embedMany } from "ai";
import { db } from "@/db";
import { kbChunks, kbDocuments } from "@/db/schema";
import { embeddingModel } from "./client";
import { recordAiCall } from "./track";

export function chunkText(
  text: string,
  targetTokens = 600,
  overlapTokens = 100
): string[] {
  const approxCharsPerToken = 4;
  const chunkSize = targetTokens * approxCharsPerToken;
  const overlap = overlapTokens * approxCharsPerToken;
  const step = Math.max(200, chunkSize - overlap);

  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= chunkSize) return [clean];

  const chunks: string[] = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(clean.length, start + chunkSize);
    if (end < clean.length) {
      const paraBreak = clean.lastIndexOf("\n\n", end);
      const lineBreak = clean.lastIndexOf("\n", end);
      const periodBreak = clean.lastIndexOf(". ", end);
      const bestBreak = Math.max(paraBreak, lineBreak, periodBreak);
      if (bestBreak > start + Math.floor(chunkSize * 0.5)) {
        end = bestBreak + 1;
      }
    }

    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start += step;
  }

  return chunks;
}

export async function embedChunksForDocument(
  documentId: string,
  text: string
): Promise<number> {
  const chunks = chunkText(text);
  if (chunks.length === 0) return 0;

  const startTime = Date.now();
  const { embeddings, usage } = await embedMany({
    model: embeddingModel,
    values: chunks,
  });

  await recordAiCall({
    feature: "embed",
    model: "text-embedding-3-small",
    inputTokens: usage?.tokens ?? chunks.length * 400,
    outputTokens: 0,
    latencyMs: Date.now() - startTime,
    success: true,
  });

  await db.delete(kbChunks).where(sql`${kbChunks.documentId} = ${documentId}`);

  await db.insert(kbChunks).values(
    chunks.map((content, idx) => ({
      documentId,
      chunkIndex: idx,
      content,
      embedding: embeddings[idx],
    }))
  );

  return chunks.length;
}

export async function searchKnowledge(
  query: string,
  k = 4,
  maxDistance = 0.65
): Promise<{ title: string; content: string; distance: number }[]> {
  const startTime = Date.now();
  const { embedding, usage } = await embed({
    model: embeddingModel,
    value: query,
  });

  await recordAiCall({
    feature: "embed",
    model: "text-embedding-3-small",
    inputTokens: usage?.tokens ?? 100,
    outputTokens: 0,
    latencyMs: Date.now() - startTime,
    success: true,
  });

  const vectorLiteral = `[${embedding.join(",")}]`;

  const rows = await db
    .select({
      title: kbDocuments.title,
      content: kbChunks.content,
      distance: sql<number>`(${kbChunks.embedding} <=> ${vectorLiteral}::vector)::float`,
    })
    .from(kbChunks)
    .innerJoin(kbDocuments, sql`${kbChunks.documentId} = ${kbDocuments.id}`)
    .where(sql`${kbDocuments.status} = 'ready'`)
    .orderBy(sql`${kbChunks.embedding} <=> ${vectorLiteral}::vector`)
    .limit(k);

  return rows.filter((r) => r.distance <= maxDistance);
}
