// @vitest-environment node
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import * as schema from "@/db/schema";

const delivery = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/modules/notifications/email-provider", () => ({
  isEmailDeliveryConfigured: () => true,
  sendEmail: delivery,
}));
const client = createClient({ url: "file::memory:" });
const database = drizzle(client, { schema });
vi.mock("@/db/client", () => ({ get db() { return database; } }));

it("keeps support records and retries only the failed recipient without duplicate sends", async () => {
  try {
    for (const file of ["0001_initial.sql", "0008_contact_requests.sql"]) {
      await client.executeMultiple(readFileSync(new URL(`../../db/migrations/${file}`, import.meta.url), "utf8"));
    }
    const { enqueueNotification, runStoreNotifications } = await import("./store-notifications");
    const id = randomUUID();
    const now = new Date().toISOString();
    const good = "one@example.test";
    const fail = "two@example.test";
    let failFirst = true;
    delivery.mockImplementation(async ({ to }) => {
      if (to === fail && failFirst) {
        failFirst = false;
        throw new Error("Provider unavailable (503)");
      }
    });
    await database.transaction(async (tx) => {
      await tx.insert(schema.supportRequests).values({ id, name: "Test", email: "visitor@example.test",
        subject: "Delivery question", message: "Where is my package?", createdAt: now, updatedAt: now });
      await enqueueNotification(tx, "support", id, [good, fail]);
    });
    await enqueueNotification(database, "support", id, [good, fail]);
    await runStoreNotifications();
    expect(delivery).toHaveBeenCalledTimes(2);
    expect(await database.select().from(schema.supportRequests)).toHaveLength(1);
    const pending = await database.select().from(schema.backgroundJobs).where(eq(schema.backgroundJobs.status, "pending"));
    expect(pending).toHaveLength(1);
    expect(pending[0].lastError).toBe("Provider HTTP 503");
    await database.update(schema.backgroundJobs).set({ runAt: now }).where(eq(schema.backgroundJobs.id, pending[0].id));
    await runStoreNotifications();
    await runStoreNotifications();
    expect(delivery).toHaveBeenCalledTimes(3);
    expect(delivery).toHaveBeenLastCalledWith(expect.objectContaining({ to: fail, idempotencyKey: pending[0].idempotencyKey, replyTo: "visitor@example.test" }));
    expect(await database.select().from(schema.backgroundJobs).where(eq(schema.backgroundJobs.status, "completed"))).toHaveLength(2);
  } finally { client.close(); }
});
