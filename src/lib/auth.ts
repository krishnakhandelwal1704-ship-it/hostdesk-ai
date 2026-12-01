import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";

export const auth = betterAuth({
  trustedOrigins: async (request) => {
    const origins = [
      "http://localhost:3000",
      "https://hostdesk-ai-production.up.railway.app",
      "https://hostdesk-ai-production-68ccff.up.railway.app",
      env.BETTER_AUTH_URL,
    ].filter(Boolean) as string[];

    const reqOrigin = request?.headers.get("origin");
    if (reqOrigin && !origins.includes(reqOrigin)) {
      origins.push(reqOrigin);
    }
    return origins;
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
      },
    },
  },
});
