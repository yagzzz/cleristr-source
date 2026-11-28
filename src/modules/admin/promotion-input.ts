import { z } from "zod";
import { optionalId, price } from "./product-input";

const optionalCount = z.string().regex(/^\d{0,6}$/).transform((value) => value ? Number(value) : null)
  .refine((value) => value === null || value > 0);

const utcDate = z.string().refine((value) => !value || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
  .transform((value) => value ? new Date(value + ":00.000Z") : null)
  .refine((value) => value === null || !Number.isNaN(value.valueOf()))
  .transform((value) => value?.toISOString() ?? null);

export const promotionInput = z.object({
  id: optionalId, name: z.string().trim().min(2).max(120),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{0,50}$/),
  kind: z.enum(["percentage", "fixed", "free_shipping"]), value: price,
  scope: z.enum(["cart", "product", "category"]), productId: optionalId, categoryId: optionalId,
  minimumCartAmount: price, maximumDiscountAmount: price, usageLimit: optionalCount,
  usagePerCustomer: optionalCount, startsAt: utcDate, endsAt: utcDate,
  automatic: z.boolean(), isActive: z.boolean(), firstOrderOnly: z.boolean(),
}).superRefine((value, ctx) => {
  const check = (ok: boolean, field: string, message: string) => {
    if (!ok) ctx.addIssue({ code: "custom", path: [field], message });
  };
  check(value.automatic || value.code.length >= 3, "code", "Kupon kodu en az 3 karakter olmalı.");
  check(value.kind === "free_shipping" || (value.value ?? 0) > 0, "value", "Pozitif bir değer gir.");
  check(value.kind !== "percentage" || (value.value ?? 0) <= 10000, "value", "Yüzde 100'ü geçemez.");
  check(value.scope !== "product" || Boolean(value.productId), "productId", "Ürün seç.");
  check(value.scope !== "category" || Boolean(value.categoryId), "categoryId", "Kategori seç.");
  check(!value.startsAt || !value.endsAt || value.startsAt < value.endsAt, "endsAt", "Bitiş başlangıçtan sonra olmalı.");
});
