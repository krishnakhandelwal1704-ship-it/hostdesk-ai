"use server";

import { revalidatePath } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { kbDocuments } from "@/db/schema";
import { requireRole } from "@/server/permissions";
import { inngest } from "@/inngest/client";

export async function listKnowledgeDocs() {
  await requireRole("admin");

  return db
    .select({
      id: kbDocuments.id,
      title: kbDocuments.title,
      status: kbDocuments.status,
      createdAt: kbDocuments.createdAt,
    })
    .from(kbDocuments)
    .orderBy(desc(kbDocuments.createdAt));
}

export async function createKnowledgeDoc(title: string, content: string) {
  const admin = await requireRole("admin");

  if (!title.trim() || !content.trim()) {
    throw new Error("Title and content are required");
  }

  const [doc] = await db
    .insert(kbDocuments)
    .values({
      title: title.trim(),
      content: content.trim(),
      uploadedBy: admin.id,
      status: "processing",
    })
    .returning();

  inngest
    .send({
      name: "kb/uploaded",
      data: { documentId: doc.id },
    })
    .catch(() => {
      // Optional when Inngest CLI is not running
    });

  revalidatePath("/admin/knowledge");
  return doc;
}

export async function deleteKnowledgeDoc(docId: string) {
  await requireRole("admin");
  await db.delete(kbDocuments).where(eq(kbDocuments.id, docId));
  revalidatePath("/admin/knowledge");
}
