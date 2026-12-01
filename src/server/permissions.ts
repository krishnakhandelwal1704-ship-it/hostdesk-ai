import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user } from "@/db/schema";

export type AppRole = "customer" | "agent" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
}

export async function getOptionalUser(): Promise<SessionUser | null> {
  const requestHeaders = await headers();
  try {
    const session = await auth.api.getSession({
      headers: requestHeaders,
    });

    if (!session?.user?.id) {
      return null;
    }

    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1);

    const dbUser = rows[0];
    if (!dbUser) {
      return null;
    }

    return {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const currentUser = await getOptionalUser();
  if (!currentUser) {
    throw new Error("UNAUTHORIZED");
  }
  return currentUser;
}

export async function requireRole(
  required: "agent" | "admin"
): Promise<SessionUser> {
  const currentUser = await requireUser();

  if (currentUser.role === "admin") {
    return currentUser;
  }

  if (required === "agent" && currentUser.role === "agent") {
    return currentUser;
  }

  throw new Error("FORBIDDEN");
}
