import { tool } from "ai";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets } from "@/db/schema";

export const mockHostingTools = {
  getServerStatus: tool({
    description:
      "Read-only mock check of a managed hosting server's health, CPU, RAM, and disk status.",
    inputSchema: z.object({
      serverId: z.string().describe("Server ID such as srv-prod-01"),
    }),
    execute: async ({ serverId }) => ({
      serverId,
      status: "online",
      cpuLoadPercent: 34,
      ramUsedPercent: 61,
      diskFreePercent: 42,
      nginxStatus: "active",
      phpFpmStatus: "active",
      note: "Mock diagnostic snapshot (read-only)",
    }),
  }),

  getCustomerPlan: tool({
    description:
      "Read-only lookup of a customer's current hosting plan and billing cycle.",
    inputSchema: z.object({
      customerId: z.string().describe("Customer user ID"),
    }),
    execute: async ({ customerId }) => ({
      customerId,
      planName: "Cloud Pro Managed (4 vCPU / 8GB RAM)",
      billingCycle: "monthly",
      autoRenew: true,
      backupsIncluded: "Daily automated + 14-day retention",
      note: "Mock plan record (read-only)",
    }),
  }),

  getCustomerTicketHistory: tool({
    description:
      "Fetch the customer's last 5 tickets (titles and statuses only) to spot recurring issues.",
    inputSchema: z.object({
      customerId: z.string().describe("Customer user ID"),
    }),
    execute: async ({ customerId }) => {
      const recent = await db
        .select({
          id: tickets.id,
          title: tickets.title,
          status: tickets.status,
          createdAt: tickets.createdAt,
        })
        .from(tickets)
        .where(eq(tickets.customerId, customerId))
        .orderBy(desc(tickets.createdAt))
        .limit(5);

      return {
        customerId,
        recentTickets: recent.map((t) => ({
          title: t.title,
          status: t.status,
        })),
      };
    },
  }),
};
