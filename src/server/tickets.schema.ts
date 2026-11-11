import { z } from "zod";

export const ticketCategoryValues = [
  "server_issue",
  "application",
  "domain_ssl",
  "backup_migration",
  "billing",
  "other",
] as const;

export const ticketPriorityValues = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export const ticketStatusValues = [
  "open",
  "in_progress",
  "waiting_on_customer",
  "resolved",
  "closed",
] as const;

export type TicketStatus = (typeof ticketStatusValues)[number];
export type TicketPriority = (typeof ticketPriorityValues)[number];
export type TicketCategory = (typeof ticketCategoryValues)[number];

export const ALLOWED_STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress"],
  in_progress: ["waiting_on_customer", "resolved"],
  waiting_on_customer: ["in_progress"],
  resolved: ["closed", "in_progress"],
  closed: [],
};

export const createTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(120, "Title must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .min(20, "Description must be at least 20 characters")
    .max(5000, "Description must be at most 5000 characters"),
});

export const addCommentSchema = z.object({
  ticketId: z.string().uuid("Invalid ticket ID"),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(5000, "Comment must be at most 5000 characters"),
  isInternal: z.boolean().optional().default(false),
  aiAssisted: z.boolean().optional().default(false),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type AddCommentInput = z.infer<typeof addCommentSchema>;
