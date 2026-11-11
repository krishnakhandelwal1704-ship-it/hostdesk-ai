import { z } from "zod";
import {
  ticketCategoryValues,
  ticketPriorityValues,
} from "@/server/tickets.schema";

export const sentimentValues = ["positive", "neutral", "negative"] as const;

export const ticketTriageSchema = z.object({
  summary: z
    .string()
    .max(140, "Summary must be at most 140 characters")
    .describe("One-line summary of the hosting issue, max 140 characters"),
  category: z.enum(ticketCategoryValues).describe("Hosting ticket category"),
  priority: z
    .enum(ticketPriorityValues)
    .describe(
      "urgent = site/server down, hacked, or wrong charge; high = slow site or broken email; medium = feature broken while site is up; low = how-to question"
    ),
  sentiment: z
    .enum(sentimentValues)
    .describe("Customer tone: positive, neutral, or negative"),
  reason: z
    .string()
    .max(240)
    .describe("Short explanation for the suggested category and priority"),
});

export type TicketTriageResult = z.infer<typeof ticketTriageSchema>;
