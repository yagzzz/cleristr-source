import "server-only";
import { and, asc, count, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import type { db } from "@/db/client";
import { couponCategories, couponProducts, coupons, orders } from "@/db/schema";
import { buildQuote } from "./quote";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function selectCheckoutPromotion(tx: Transaction, input: {
  code?: string; now: string; email: string; userId?: string;
  catalog: { productId: string; categoryId: string | null }[];
  quoteInput: Parameters<typeof buildQuote>[0];
}) {
  const regular = buildQuote(input.quoteInput);
  const campaigns = await tx.select().from(coupons).where(and(
    input.code ? and(eq(coupons.code, input.code), eq(coupons.automatic, false)) : eq(coupons.automatic, true),
    eq(coupons.isActive, true),
    or(isNull(coupons.startsAt), lte(coupons.startsAt, input.now)),
    or(isNull(coupons.endsAt), gte(coupons.endsAt, input.now)),
  )).orderBy(asc(coupons.id));
  const consumingOrder = inArray(orders.paymentStatus, ["pending", "paid", "partially_refunded", "refunded"]);
  const emailMatch = sql`lower(${orders.email}) = ${input.email.trim().toLowerCase()}`;
  const identity = input.userId ? or(eq(orders.userId, input.userId), emailMatch) : emailMatch;
  let best: { id: string; code: string; automatic: boolean; quote: ReturnType<typeof buildQuote> } | undefined;

  for (const campaign of campaigns) {
    if (campaign.scope === "customer" && (!input.userId || campaign.conditionsJson?.userId !== input.userId)) continue;
    let eligibleProductIds: string[] | undefined;
    if (campaign.scope === "product") {
      const targets = await tx.select({ id: couponProducts.productId }).from(couponProducts).where(eq(couponProducts.couponId, campaign.id));
      eligibleProductIds = targets.map(({ id }) => id);
    } else if (campaign.scope === "category") {
      const targets = await tx.select({ id: couponCategories.categoryId }).from(couponCategories).where(eq(couponCategories.couponId, campaign.id));
      const categories = new Set(targets.map(({ id }) => id));
      eligibleProductIds = input.catalog.filter((item) => item.categoryId && categories.has(item.categoryId)).map((item) => item.productId);
    }

    const quote = buildQuote({ ...input.quoteInput, coupon: { ...campaign, eligibleProductIds } });
    if (quote.totalAmount >= (best?.quote.totalAmount ?? regular.totalAmount) || quote.totalAmount <= 0) continue;
    const [used] = await tx.select({ total: count(), customer: sql<number>`coalesce(sum(case when ${identity} then 1 else 0 end),0)` })
      .from(orders).where(and(eq(orders.couponId, campaign.id), consumingOrder));
    if ((campaign.usageLimit !== null && used.total >= campaign.usageLimit) || Number(used.customer) >= campaign.usagePerCustomer) continue;
    if (campaign.firstOrderOnly) {
      const [past] = await tx.select({ id: orders.id }).from(orders).where(and(identity, consumingOrder)).limit(1);
      if (past) continue;
    }
    best = { id: campaign.id, code: campaign.code, automatic: campaign.automatic, quote };
  }

  if (input.code && !best) throw new Error("Bu kupon sepete uygulanamıyor.");
  return best ? { coupon: best, quote: best.quote } : { coupon: undefined, quote: regular };
}
