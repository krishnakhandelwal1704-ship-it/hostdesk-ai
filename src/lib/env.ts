import { z } from "zod";

const isBuildPhase =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.env.npm_lifecycle_event === "build";

const normalizedAuthUrl =
  process.env.BETTER_AUTH_URL?.trim() ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : undefined) ||
  "https://hostdesk-ai-wb48.vercel.app";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(16, "BETTER_AUTH_SECRET must be at least 16 chars"),
  BETTER_AUTH_URL: z.string().url("BETTER_AUTH_URL must be a valid URL"),
  OPENAI_API_KEY: z.string().optional(),
});

const rawEnv = {
  DATABASE_URL: process.env.DATABASE_URL?.trim(),
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET?.trim(),
  BETTER_AUTH_URL: normalizedAuthUrl,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY?.trim(),
};

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success && !isBuildPhase) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors
  );
  throw new Error(
    "Invalid environment variables. Check your environment configuration."
  );
}

export const env = parsed.success
  ? parsed.data
  : {
      DATABASE_URL:
        rawEnv.DATABASE_URL ||
        "postgresql://placeholder:placeholder@localhost:5432/hostdesk",
      BETTER_AUTH_SECRET:
        rawEnv.BETTER_AUTH_SECRET ||
        "build-time-placeholder-secret-key-2026",
      BETTER_AUTH_URL: normalizedAuthUrl,
      OPENAI_API_KEY: rawEnv.OPENAI_API_KEY,
    };
