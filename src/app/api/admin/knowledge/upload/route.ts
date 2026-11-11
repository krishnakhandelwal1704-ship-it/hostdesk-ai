import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import { getOptionalUser } from "@/server/permissions";
import { createKnowledgeDoc } from "@/server/knowledge";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (currentUser.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: admin only" },
      { status: 403 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const customTitle = (formData.get("title") as string | null)?.trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File size must be 5 MB or less" },
      { status: 400 }
    );
  }

  const lower = file.name.toLowerCase();
  if (
    !lower.endsWith(".md") &&
    !lower.endsWith(".txt") &&
    !lower.endsWith(".pdf")
  ) {
    return NextResponse.json(
      { error: "Only .md, .txt, and .pdf files are supported" },
      { status: 400 }
    );
  }

  let extractedText = "";
  if (lower.endsWith(".pdf")) {
    const buffer = await file.arrayBuffer();
    const pdfRes = await extractText(new Uint8Array(buffer));
    extractedText = Array.isArray(pdfRes.text)
      ? pdfRes.text.join("\n\n")
      : String(pdfRes.text || "");
  } else {
    extractedText = await file.text();
  }

  if (!extractedText.trim()) {
    return NextResponse.json(
      { error: "Could not extract text from document" },
      { status: 400 }
    );
  }

  const doc = await createKnowledgeDoc(customTitle || file.name, extractedText);

  return NextResponse.json({ ok: true, doc });
}
