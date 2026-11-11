import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/server/permissions";

async function RootRedirect(): Promise<ReactNode> {
  const currentUser = await getOptionalUser();

  if (!currentUser) {
    redirect("/login");
  }

  if (currentUser.role === "agent" || currentUser.role === "admin") {
    redirect("/agent/tickets");
  }

  redirect("/tickets");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
