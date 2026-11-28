// @vitest-environment node
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";

const captured = vi.hoisted(() => ({ send: vi.fn(async () => ({ id: "test", provider: "test" })) }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/notifications/email-provider", () => ({
  isEmailDeliveryConfigured: () => true,
  sendEmail: captured.send,
}));

const client = createClient({ url: "file::memory:" });
const database = drizzle(client, { schema });
vi.mock("@/db/client", () => ({ get db() { return database; } }));

afterEach(() => {
  vi.useRealTimers();
  client.close();
});

it("issues an account-bound code, renders it into email, waits and revokes it", async () => {
  await client.executeMultiple(readFileSync(new URL("../../db/migrations/0001_initial.sql", import.meta.url), "utf8"));
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-04T12:00:00Z"));
  const now = new Date().toISOString();
  await database.insert(schema.users).values({ id: "buyer", email: "buyer@example.test", passwordHash: "fixture",
    firstName: "Deneme <Örnek>", marketingEmailOptIn: true, emailVerifiedAt: now, createdAt: now, updatedAt: now });
  await database.insert(schema.automationFlows).values({
    id: "welcome", name: "Welcome", status: "active", triggerEvent: "customer.email_verified",
    publishedAt: "2026-11-04T11:00:00Z", createdAt: now, updatedAt: now,
    definitionJson: { trigger: "customer.email_verified", abandonAfterMinutes: 60, steps: [
      { type: "coupon", percent: 15, hours: 48 },
      { type: "email", subject: "Merhaba {{customer.name}}", body: "", blocks: [{ type: "heading", text: "{{customer.name}}" }, { type: "text", text: "{{coupon.code}} / {{coupon.expiresAt}}" }, { type: "button", text: "Mağazaya git", href: "https://cleristr.com/magaza" }] },
      { type: "delay", minutes: 60 }, { type: "revoke" },
    ] },
  });
  const { runAutomationTick } = await import("./automation-worker");
  const secret = "local-test-secret-for-automation-0001";
  await runAutomationTick(secret);
  const [coupon] = await database.select().from(schema.coupons);
  expect(coupon).toMatchObject({ value: 1500, usageLimit: 1, scope: "customer", conditionsJson: { userId: "buyer" } });
  await runAutomationTick(secret);
  expect(captured.send).toHaveBeenCalledOnce();
  expect(captured.send).toHaveBeenCalledWith(expect.objectContaining({ subject: "Merhaba Deneme <Örnek>", text: expect.stringContaining(coupon.code), html: expect.stringContaining("<h2>Deneme &lt;Örnek&gt;</h2>") }));
  await runAutomationTick(secret);
  expect((await runAutomationTick(secret)).processed).toBe(0);
  vi.setSystemTime(new Date("2026-11-04T13:01:00Z"));
  await runAutomationTick(secret);
  const [revoked] = await database.select().from(schema.coupons).where(eq(schema.coupons.id, coupon.id));
  expect(revoked.isActive).toBe(false);
});
