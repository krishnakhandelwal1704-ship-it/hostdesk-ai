"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AppRole } from "@/server/permissions";

interface NavbarProps {
  userName: string;
  role: AppRole;
}

export function Navbar({ userName, role }: NavbarProps) {
  const router = useRouter();

  async function handleLogout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/tickets" className="font-semibold text-slate-900">
            HostDesk AI
          </Link>

          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/tickets"
              className="text-slate-600 hover:text-slate-900"
            >
              My Tickets
            </Link>
            <Link
              href="/tickets/new"
              className="text-slate-600 hover:text-slate-900"
            >
              New Ticket
            </Link>

            {(role === "agent" || role === "admin") && (
              <>
                <Link
                  href="/agent"
                  className="text-slate-600 hover:text-slate-900"
                >
                  Agent Dashboard
                </Link>
                <Link
                  href="/agent/tickets"
                  className="text-slate-600 hover:text-slate-900"
                >
                  All Tickets
                </Link>
              </>
            )}

            {role === "admin" && (
              <>
                <Link
                  href="/admin/users"
                  className="text-slate-600 hover:text-slate-900"
                >
                  Users
                </Link>
                <Link
                  href="/admin/knowledge"
                  className="text-slate-600 hover:text-slate-900"
                >
                  Knowledge Base
                </Link>
                <Link
                  href="/admin/ai-usage"
                  className="text-slate-600 hover:text-slate-900"
                >
                  AI Usage
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-700">{userName}</span>
          <Badge variant="outline" className="capitalize">
            {role}
          </Badge>
          <Button variant="outline" size="sm" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </div>
    </header>
  );
}
