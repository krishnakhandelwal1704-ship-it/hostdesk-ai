import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";

const ADMIN_EMAIL = "admin@hostdesk.local";
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || "Admin@12345";
const ADMIN_NAME = "HostDesk Admin";

export async function ensureAdminAccount() {
  try {
    const existing = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.email, ADMIN_EMAIL))
      .limit(1);

    if (existing.length > 0 && existing[0].role !== "admin") {
      await db
        .update(user)
        .set({ role: "admin", name: ADMIN_NAME })
        .where(eq(user.id, existing[0].id));
    }
  } catch {
    // Ignore if DB is still initializing
  }

  return { email: ADMIN_EMAIL, password: ADMIN_PASSWORD };
}
