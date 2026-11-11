"use server";

import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireRole, type AppRole } from "@/server/permissions";

export async function listUsers() {
  await requireRole("admin");

  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.createdAt));
}

export async function updateUserRole(targetUserId: string, newRole: AppRole) {
  const admin = await requireRole("admin");

  if (admin.id === targetUserId && newRole !== "admin") {
    throw new Error("You cannot remove your own admin role.");
  }

  await db
    .update(user)
    .set({ role: newRole, updatedAt: new Date() })
    .where(eq(user.id, targetUserId));

  revalidatePath("/admin/users");
}
