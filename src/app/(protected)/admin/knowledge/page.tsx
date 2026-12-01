import { listKnowledgeDocs } from "@/server/knowledge";
import { KnowledgeManager } from "@/components/KnowledgeManager";

export const dynamic = "force-dynamic";

export default async function AdminKnowledgePage() {
  const docs = await listKnowledgeDocs();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Knowledge Base Documents
        </h1>
        <p className="text-sm text-slate-600">
          Upload .md, .txt, or .pdf hosting guides (max 5 MB) so AI drafts cite real policies.
        </p>
      </div>
      <KnowledgeManager initialDocs={docs} />
    </div>
  );
}
