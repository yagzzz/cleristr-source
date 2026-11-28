"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { categories, couponCategories, couponProducts, coupons, products } from "@/db/schema";
import { promotionInput } from "@/modules/admin/promotion-input";
import { requirePermission } from "@/modules/auth/session";
import { recordChange } from "../mutations";

export async function savePromotion(formData: FormData) {
  const actor = await requirePermission("marketing.update");
  const input = promotionInput.parse({ ...Object.fromEntries(formData),
    automatic: formData.get("automatic") === "on", isActive: formData.get("isActive") === "on",
    firstOrderOnly: formData.get("firstOrderOnly") === "on",
  });
  const id = input.id ?? randomUUID();
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    if (input.id && !previous) throw new Error("Kampanya bulunamadı.");
    if (previous?.scope === "customer") throw new Error("Müşteriye bağlı kupon otomasyondan yönetilir.");
    const values = {
      name: input.name, code: input.automatic ? previous?.automatic ? previous.code : `AUTO-${id}`.toUpperCase() : input.code,
      kind: input.kind, value: input.kind === "free_shipping" ? 0 : input.value ?? 0,
      scope: input.scope, minimumCartAmount: input.minimumCartAmount, maximumDiscountAmount: input.maximumDiscountAmount,
      usageLimit: input.usageLimit, usagePerCustomer: input.usagePerCustomer ?? (input.automatic ? 999999 : 1),
      startsAt: input.startsAt, endsAt: input.endsAt, automatic: input.automatic, isActive: input.isActive,
      firstOrderOnly: input.firstOrderOnly, updatedAt: now,
    };
    if (previous) await tx.update(coupons).set(values).where(eq(coupons.id, id));
    else await tx.insert(coupons).values({ ...values, id, createdAt: now });
    await tx.delete(couponProducts).where(eq(couponProducts.couponId, id));
    await tx.delete(couponCategories).where(eq(couponCategories.couponId, id));
    if (input.scope === "product" && input.productId) {
      const [target] = await tx.select({ id: products.id }).from(products).where(eq(products.id, input.productId)).limit(1);
      if (!target) throw new Error("Ürün bulunamadı.");
      await tx.insert(couponProducts).values({ couponId: id, productId: input.productId });
    }
    if (input.scope === "category" && input.categoryId) {
      const [target] = await tx.select({ id: categories.id }).from(categories).where(eq(categories.id, input.categoryId)).limit(1);
      if (!target) throw new Error("Kategori bulunamadı.");
      await tx.insert(couponCategories).values({ couponId: id, categoryId: input.categoryId });
    }
    await recordChange(tx, { actorId: actor.id, action: previous ? "promotion.updated" : "promotion.created",
      entityType: "promotion", entityId: id, summary: input.name, now,
      before: previous ? { isActive: previous.isActive, scope: previous.scope } : undefined,
      after: { isActive: input.isActive, scope: input.scope, automatic: input.automatic } });
  });
  revalidatePath("/admin/promotions");
}
