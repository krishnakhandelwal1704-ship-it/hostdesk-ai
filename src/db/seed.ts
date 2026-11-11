import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { eq, inArray } from "drizzle-orm";
import { db } from "./index";
import { user, tickets, ticketEvents, comments } from "./schema";
import { auth } from "../lib/auth";

const DEMO_USERS = [
  { email: "admin@demo.test", name: "Admin Lead", role: "admin" as const },
  { email: "agent@demo.test", name: "Ravi Support", role: "agent" as const },
  { email: "customer@demo.test", name: "Ananya Hosting", role: "customer" as const },
];

const SAMPLE_TICKETS = [
  {
    title: "502 Bad Gateway on production WooCommerce store",
    description:
      "Our main WooCommerce store on srv-prod-01 started returning 502 Bad Gateway 15 minutes ago after a plugin update. Customers cannot checkout.",
    status: "open" as const,
    priority: "urgent" as const,
    category: "application" as const,
  },
  {
    title: "Let's Encrypt SSL renewal failing for shop.example.com",
    description:
      "Auto-renewal failed with ACME challenge timeout. Domain DNS A record points to 192.0.2.44. Please help renew before expiry tomorrow.",
    status: "in_progress" as const,
    priority: "high" as const,
    category: "domain_ssl" as const,
  },
  {
    title: "Charged twice for monthly Cloud VPS invoice #INV-9021",
    description:
      "My credit card was billed $48 twice on Nov 10 for server srv-prod-01. Please refund the duplicate charge.",
    status: "open" as const,
    priority: "urgent" as const,
    category: "billing" as const,
  },
  {
    title: "How to schedule automated daily off-site backups?",
    description:
      "We want to keep 14 days of automated backups in S3-compatible storage. Where can I configure the retention policy in the dashboard?",
    status: "resolved" as const,
    priority: "low" as const,
    category: "backup_migration" as const,
  },
  {
    title: "High CPU load (98%) from php-fpm workers on srv-app-02",
    description:
      "Server response times jumped from 200ms to 8 seconds. top shows multiple php-fpm processes consuming 100% CPU.",
    status: "waiting_on_customer" as const,
    priority: "high" as const,
    category: "server_issue" as const,
  },
];

async function seed() {
  console.log("Seeding HostDesk AI demo data...");

  const demoEmails = DEMO_USERS.map((u) => u.email);
  const existingUsers = await db
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.email, demoEmails));

  if (existingUsers.length > 0) {
    const ids = existingUsers.map((u) => u.id);
    await db.delete(user).where(inArray(user.id, ids));
  }

  const createdUsers: Record<string, string> = {};

  for (const u of DEMO_USERS) {
    const res = await auth.api.signUpEmail({
      body: {
        email: u.email,
        password: "password123",
        name: u.name,
      },
    });

    if (res?.user?.id) {
      await db
        .update(user)
        .set({ role: u.role })
        .where(eq(user.id, res.user.id));
      createdUsers[u.role] = res.user.id;
    }
  }

  const customerId = createdUsers["customer"];
  const agentId = createdUsers["agent"];

  for (let i = 0; i < 30; i++) {
    const template = SAMPLE_TICKETS[i % SAMPLE_TICKETS.length];
    const [t] = await db
      .insert(tickets)
      .values({
        title: `${template.title} (#${i + 1})`,
        description: template.description,
        status: template.status,
        priority: template.priority,
        category: template.category,
        customerId,
        assigneeId: template.status !== "open" ? agentId : null,
        aiStatus: "done",
        aiSummary: `Hosting issue: ${template.title.slice(0, 80)}`,
        aiSuggestedCategory: template.category,
        aiSuggestedPriority: template.priority,
        aiSentiment: template.priority === "urgent" ? "negative" : "neutral",
      })
      .returning();

    await db.insert(ticketEvents).values({
      ticketId: t.id,
      actorId: customerId,
      type: "created",
      fromValue: null,
      toValue: "open",
    });

    if (template.status !== "open") {
      await db.insert(comments).values({
        ticketId: t.id,
        authorId: agentId,
        body: "Hi! I am checking your server logs and configuration now. Will update you shortly.",
        isInternal: false,
      });
    }
  }

  console.log("Seed complete! Logins (password: password123):");
  console.log("- admin@demo.test");
  console.log("- agent@demo.test");
  console.log("- customer@demo.test");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
