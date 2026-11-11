import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  for (const c of cookieStore.getAll()) {
    const name = c.name.toLowerCase();
    if (
      name.includes("session") ||
      name.includes("better-auth") ||
      name.includes("auth")
    ) {
      cookieStore.set(c.name, "", {
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
      });
    }
  }
  return NextResponse.json({ ok: true });
}
