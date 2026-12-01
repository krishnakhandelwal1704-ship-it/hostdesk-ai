import Link from "next/link";
import { BookOpen, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const KB_ARTICLES = [
  {
    title: "Let's Encrypt SSL & HTTPS Troubleshooting",
    category: "Domain & SSL",
    summary:
      "Verify DNS A/AAAA records point to the hosting IP, confirm port 80/443 reachability, and check CDN proxy rules before re-issuing certificates.",
  },
  {
    title: "502 Bad Gateway & High CPU/RAM Load",
    category: "Server & App",
    summary:
      "Inspect PHP-FPM/app worker health, RAM limits, and error logs; enable page/object caching and isolate heavy plugins or traffic spikes.",
  },
  {
    title: "DNS Records & Propagation Guide",
    category: "DNS",
    summary:
      "Configure A, AAAA, CNAME, MX, and TXT records accurately; standard DNS propagation typically takes 5 minutes to 24 hours.",
  },
  {
    title: "Daily Automated Backups & Safe Restore",
    category: "Backups",
    summary:
      "Confirm snapshot timestamps before restoring files or databases, as a restore overwrites newer changes made after that snapshot.",
  },
];

export default function AdminKnowledgeBasePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Knowledge Base
          </h1>
          <p className="text-sm text-slate-600">
            Reference runbooks used to support customer tickets and AI draft replies.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/tickets">
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            Back to Tickets Queue
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {KB_ARTICLES.map((doc) => (
          <Card key={doc.title} className="border-slate-200 bg-white">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-slate-600" />
                  <span>{doc.title}</span>
                </CardTitle>
                <Badge variant="outline" className="text-[11px]">
                  {doc.category}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-600 leading-relaxed">
                {doc.summary}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
