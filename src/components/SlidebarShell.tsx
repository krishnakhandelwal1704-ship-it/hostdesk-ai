"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Ticket,
  PlusCircle,
  LayoutDashboard,
  ListChecks,
  Users,
  BookOpen,
  BarChart3,
  LogOut,
  UserPlus,
  ShieldCheck,
  Headset,
} from "lucide-react";
import { SupportChatWidget } from "@/components/SupportChatWidget";

interface SlidebarShellProps {
  userName: string;
  role: "customer" | "agent" | "admin";
  children: ReactNode;
}

export function SlidebarShell({
  userName,
  role,
  children,
}: SlidebarShellProps) {
  const pathname = usePathname();
  const isAdmin = role === "admin";
  const isAgent = role === "agent";
  const isStaff = isAdmin || isAgent;

  const customerNav = [
    { href: "/tickets", label: "My Tickets", icon: Ticket },
    { href: "/tickets/new", label: "New Ticket", icon: PlusCircle },
  ];

  const agentNav = [
    { href: "/agent/tickets", label: "Ticket Queue", icon: ListChecks },
  ];

  const adminWorkspaceNav = [
    { href: "/admin", label: "Admin Overview", icon: LayoutDashboard },
    { href: "/admin/tickets", label: "All Tickets Queue", icon: ListChecks },
  ];

  const adminManagementNav = [
    { href: "/admin/users", label: "Users & Roles", icon: Users },
    { href: "/admin/kb", label: "Knowledge Base", icon: BookOpen },
    { href: "/admin/ai-usage", label: "AI Usage & Cost", icon: BarChart3 },
  ];

  async function handleLogout() {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => null);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/login";
  }

  function isActiveLink(href: string) {
    if (href === "/admin") {
      return pathname === "/admin";
    }
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-900" />
            <span className="font-semibold text-base tracking-tight text-slate-900">
              HostDesk AI
            </span>
          </div>

          {isAdmin ? (
            <>
              <div className="space-y-1">
                <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Admin Panel
                </p>
                <nav className="space-y-1 pt-1">
                  {adminWorkspaceNav.map((item) => {
                    const Icon = item.icon;
                    const active = isActiveLink(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-slate-900 text-white"
                            : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-1">
                <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Admin Controls
                </p>
                <nav className="space-y-1 pt-1">
                  {adminManagementNav.map((item) => {
                    const Icon = item.icon;
                    const active = isActiveLink(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-slate-900 text-white"
                            : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </>
          ) : isAgent ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Agent Workspace
              </p>
              <nav className="space-y-1 pt-1">
                {agentNav.map((item) => {
                  const Icon = item.icon;
                  const active = isActiveLink(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-slate-900 text-white"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                User Panel
              </p>
              <nav className="space-y-1 pt-1">
                {customerNav.map((item) => {
                  const Icon = item.icon;
                  const active = isActiveLink(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-slate-900 text-white"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-3.5 space-y-2.5 bg-slate-50/60">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {userName}
              </p>
              <p className="text-[11px] text-slate-500 capitalize">{role}</p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                isAdmin
                  ? "bg-slate-900 text-white"
                  : isAgent
                  ? "bg-slate-700 text-white"
                  : "bg-slate-200 text-slate-800"
              }`}
            >
              {isAdmin && <ShieldCheck className="h-3 w-3" />}
              {isAgent && <Headset className="h-3 w-3" />}
              {isAdmin ? "Admin" : isAgent ? "Agent" : "User"}
            </span>
          </div>

          {!isStaff && (
            <Link
              href="/signup"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Create New Account</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout / Switch Account</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <span>
              {isAdmin
                ? "Admin Panel • Support Operations"
                : isAgent
                ? "Agent Panel • Ticket Queue"
                : "User Panel • Support Portal"}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-xs text-slate-500">
              Live synced with tickets & comments
            </span>
          </div>
          {!isStaff && (
            <Link
              href="/tickets/new"
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
            >
              + Create Ticket
            </Link>
          )}
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">{children}</main>
      </div>

      {!isStaff && <SupportChatWidget />}
    </div>
  );
}
