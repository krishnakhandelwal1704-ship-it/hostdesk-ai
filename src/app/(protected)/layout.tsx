import type { ReactNode } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { SlidebarShell } from "@/components/SlidebarShell";

export const dynamic = "force-dynamic";

type UserRole = "customer" | "agent" | "admin";

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  let userName = "Customer";
  let role: UserRole = "customer";

  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (session?.user) {
      userName = session.user.name || session.user.email || "Customer";
      const rawRole = (session.user as { role?: string }).role;
      if (rawRole === "admin" || rawRole === "agent" || rawRole === "customer") {
        role = rawRole;
      }
    }
  } catch {
    // Fallback to default customer shell if session lookup isn't active
  }

  return (
    <SlidebarShell userName={userName} role={role}>
      {children}
    </SlidebarShell>
  );
}
