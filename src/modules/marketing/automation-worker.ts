import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, gt, inArray, isNotNull, lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { automationFlows, automationRuns, cartItems, carts, contacts, coupons, orders, products, productVariants, users } from "@/db/schema";
import { isEmailDeliveryConfigured, sendEmail } from "@/modules/notifications/email-provider";
import { emailNeedsCoupon, renderWorkflowEmail, workflow, type Workflow } from "./workflow";
import { unsubscribeToken } from "./unsubscribe";

const shifted = (date: string, minutes: number) => new Date(Date.parse(date) + minutes * 60000).toISOString();
const stableId = (...parts: string[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const paid = inArray(orders.paymentStatus, ["paid", "partially_refunded", "refunded"]);
const isOptedIn = and(eq(users.status, "active"), eq(users.role, "customer"), eq(users.marketingEmailOptIn, true), isNotNull(users.emailVerifiedAt));

async function enroll(now: string) {
  const flows = await db.select().from(automationFlows).where(eq(automationFlows.status, "active"));
  for (const flow of flows) {
    const parsed = workflow.safeParse(flow.definitionJson);
    if (!parsed.success || !flow.publishedAt) continue;
    const definition = parsed.data;
    const candidates = definition.trigger === "cart.abandoned"
      ? await db.select({ userId: users.id, cartId: carts.id, changedAt: carts.updatedAt }).from(carts)
        .innerJoin(users, eq(users.id, carts.userId)).where(and(
          isOptedIn, sql`${carts.id} like 'automation-cart-%'`,
          gt(carts.updatedAt, shifted(now, -10080)),
          lte(carts.updatedAt, shifted(now, -definition.abandonAfterMinutes)),
          sql`exists (select 1 from cart_items where cart_id = ${carts.id})`,
          sql`not exists (select 1 from automation_runs where flow_id = ${flow.id}
            and json_extract(context_json, '$.userId') = ${users.id}
            and (started_at > ${shifted(now, -10080)} or json_extract(context_json, '$.changedAt') = ${carts.updatedAt}))`,
        )).orderBy(asc(carts.updatedAt)).limit(50)
      : await db.select({ userId: users.id, cartId: sql<null>`null`, changedAt: users.emailVerifiedAt }).from(users)
        .where(and(isOptedIn, gt(users.emailVerifiedAt, flow.publishedAt),
          sql`not exists (select 1 from automation_runs where flow_id = ${flow.id}
            and json_extract(context_json, '$.userId') = ${users.id})`)).orderBy(asc(users.emailVerifiedAt)).limit(50);
    for (const candidate of candidates) {
      if (!candidate.changedAt) continue;
      const id = stableId(flow.id, candidate.userId, definition.trigger === "cart.abandoned" ? candidate.changedAt : "welcome");
      await db.insert(automationRuns).values({
        id, flowId: flow.id, flowVersion: flow.version, status: "waiting", currentNodeKey: "0", nextRunAt: now,
        contextJson: { ...candidate, definition }, startedAt: now, updatedAt: now,
      }).onConflictDoNothing();
    }
  }
}

async function boughtAfter(user: { id: string; email: string }, since: string) {
  const [match] = await db.select({ id: orders.id }).from(orders).where(and(
    paid, gt(orders.createdAt, since),
    or(eq(orders.userId, user.id), sql`lower(${orders.email}) = ${user.email.toLowerCase()}`),
  )).limit(1);
  return Boolean(match);
}

async function revokeRunCoupons(runId: string, now: string, exceptId?: string) {
  await db.update(coupons).set({ isActive: false, updatedAt: now }).where(and(
    sql`json_extract(${coupons.conditionsJson}, '$.automationRunId') = ${runId}`,
    exceptId ? sql`${coupons.id} <> ${exceptId}` : undefined,
  ));
}

async function cartStillAvailable(cartId: string, changedAt: string) {
  const [cart] = await db.select({ updatedAt: carts.updatedAt }).from(carts).where(eq(carts.id, cartId)).limit(1);
  if (cart?.updatedAt !== changedAt) return false;
  const [item] = await db.select({ id: cartItems.id }).from(cartItems)
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, cartItems.productId)).where(and(
      eq(cartItems.cartId, cartId), eq(products.status, "published"), eq(productVariants.status, "active"),
      or(eq(products.trackInventory, false), eq(products.allowPreorder, true), sql`${productVariants.stockQuantity} >= ${cartItems.quantity}`),
    )).limit(1);
  return Boolean(item);
}

async function runStep(run: typeof automationRuns.$inferSelect, now: string, secret: string) {
  const context = run.contextJson as { userId: string; cartId: string | null; changedAt: string; definition: Workflow; attempts?: number };
  const definition = workflow.parse(context.definition);
  const index = Number(run.currentNodeKey ?? "0");
  const step = definition.steps[index];
  const [flow] = await db.select({ status: automationFlows.status }).from(automationFlows).where(eq(automationFlows.id, run.flowId));
  const [account] = await db.select({ id: users.id, email: users.email, name: users.firstName }).from(users)
    .where(and(eq(users.id, context.userId), isOptedIn)).limit(1);
  const [blocked] = account ? await db.select({ id: contacts.id }).from(contacts)
    .where(and(eq(contacts.email, account.email), inArray(contacts.status, ["unsubscribed", "suppressed", "bounced"]))).limit(1) : [];

  const stop = async () => {
    await revokeRunCoupons(run.id, now);
    await db.update(automationRuns).set({ status: "cancelled", nextRunAt: null, completedAt: now, updatedAt: now }).where(eq(automationRuns.id, run.id));
  };
  if (flow?.status !== "active" || !account || blocked ||
      ((context.cartId || step?.type === "no_purchase") && await boughtAfter(account, context.changedAt)) ||
      (context.cartId && !await cartStillAvailable(context.cartId, context.changedAt))) return stop();

  if (!step) {
    await db.update(automationRuns).set({ status: "completed", nextRunAt: null, completedAt: now, updatedAt: now }).where(eq(automationRuns.id, run.id));
    return;
  }
  let nextAt = now;
  if (step.type === "delay") nextAt = shifted(now, step.minutes);
  if (step.type === "coupon") {
    const id = stableId(run.id, String(index));
    await revokeRunCoupons(run.id, now, id);
    await db.insert(coupons).values({
      id, code: `CL-${randomBytes(8).toString("hex").toUpperCase()}`, name: "Otomasyon kuponu",
      kind: "percentage", value: step.percent * 100, scope: "customer", usageLimit: 1, usagePerCustomer: 1,
      startsAt: now, endsAt: shifted(now, step.hours * 60), conditionsJson: { automationRunId: run.id, userId: account.id },
      createdAt: now, updatedAt: now,
    }).onConflictDoNothing({ target: coupons.id });
  }
  if (step.type === "revoke") await revokeRunCoupons(run.id, now);
  if (step.type === "email") {
    const [coupon] = await db.select({ code: coupons.code, expiresAt: coupons.endsAt }).from(coupons).where(and(
      sql`json_extract(${coupons.conditionsJson}, '$.automationRunId') = ${run.id}`, eq(coupons.isActive, true), gt(coupons.endsAt, now),
    )).limit(1);
    if (!coupon && emailNeedsCoupon(step)) throw new Error("ACTIVE_COUPON_MISSING");
    const values = {
      "customer.name": account.name ?? "Merhaba",
      "coupon.code": coupon?.code ?? "",
      "coupon.expiresAt": coupon?.expiresAt ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(coupon.expiresAt)) : "",
    };
    const unsubscribe = new URL("/api/marketing/unsubscribe", process.env.APP_URL || "http://localhost:3000");
    unsubscribe.searchParams.set("token", unsubscribeToken(account.id, secret));
    await sendEmail({
      to: account.email, ...renderWorkflowEmail(step, values, unsubscribe.href),
      idempotencyKey: `automation/${run.id}/${index}`,
      headers: { "List-Unsubscribe": `<${unsubscribe.href}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  }
  await db.update(automationRuns).set({
    status: "waiting", currentNodeKey: String(index + 1), nextRunAt: nextAt, updatedAt: now, lastError: null,
    contextJson: { ...context, attempts: 0 },
  }).where(eq(automationRuns.id, run.id));
}

export async function runAutomationTick(secret: string) {
  const now = new Date().toISOString();
  await db.update(coupons).set({ isActive: false, updatedAt: now }).where(and(
    eq(coupons.isActive, true), eq(coupons.scope, "customer"),
    sql`json_extract(${coupons.conditionsJson}, '$.automationRunId') is not null`, lt(coupons.endsAt, now),
  ));
  if (!isEmailDeliveryConfigured()) return { processed: 0, delivery: "unconfigured" };
  await enroll(now);
  const due = await db.select().from(automationRuns).where(and(eq(automationRuns.status, "waiting"), lte(automationRuns.nextRunAt, now)))
    .orderBy(asc(automationRuns.nextRunAt)).limit(10);
  let processed = 0;
  for (const run of due) {
    if (!run.nextRunAt) continue;
    const [claimed] = await db.update(automationRuns).set({ nextRunAt: shifted(now, 3) }).where(and(
      eq(automationRuns.id, run.id), eq(automationRuns.status, "waiting"), eq(automationRuns.nextRunAt, run.nextRunAt),
    )).returning({ id: automationRuns.id });
    if (!claimed) continue;
    try {
      await runStep(run, now, secret);
      processed++;
    } catch (error) {
      const attempts = Number(run.contextJson.attempts ?? 0) + 1;
      const retry = process.env.EMAIL_PROVIDER === "resend" && attempts < 4 && !(error instanceof Error && error.message === "ACTIVE_COUPON_MISSING");
      await db.update(automationRuns).set({
        status: retry ? "waiting" : "failed", lastError: "STEP_FAILED", updatedAt: now,
        nextRunAt: retry ? shifted(now, 5 * attempts) : null, contextJson: { ...run.contextJson, attempts },
      }).where(eq(automationRuns.id, run.id));
      if (!retry) await revokeRunCoupons(run.id, now);
      console.warn(JSON.stringify({ event: "automation.step_failed", runId: run.id, attempts, retry }));
    }
  }
  return { processed, delivery: "configured" };
}
