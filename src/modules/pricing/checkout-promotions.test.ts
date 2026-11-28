// @vitest-environment node
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { selectCheckoutPromotion } from "./checkout-promotions";

vi.mock("server-only", () => ({}));

it("uses the best eligible automatic promotion and reserves a limited code against pending orders", async () => {
  const client = createClient({ url: "file::memory:" });
  try {
    await client.executeMultiple(readFileSync(new URL("../../db/migrations/0001_initial.sql", import.meta.url), "utf8"));
    const db = drizzle(client, { schema });
    const now = "2026-11-04T11:00:00.000Z";
    const input = {
      now, email: "buyer@example.test",
      catalog: [{ productId: "one", categoryId: null }],
      quoteInput: {
        requestedLines: [{ variantId: "v1", quantity: 1 }],
        catalog: [{ variantId: "v1", productId: "one", name: "Item", unitPriceAmount: 10000,
          stockQuantity: 5, trackInventory: true, allowPreorder: false, taxRateBps: 2000, taxIncluded: true }],
        shipping: { baseAmount: 500, freeThresholdAmount: null },
      },
    };
    for (const [id, code, value, automatic, endsAt] of [
      ["low", "AUTO-LOW", 500, 1, null],
      ["high", "AUTO-HIGH", 2000, 1, null],
      ["old", "AUTO-OLD", 9000, 1, "2026-11-03T00:00:00.000Z"],
      ["manual", "ONE", 1000, 0, null],
    ] as const) {
      await client.execute({ sql: `insert into coupons(id,code,name,kind,value,automatic,usage_limit,ends_at,created_at,updated_at)
        values (?,?,?,'percentage',?,?,1,?,?,?)`, args: [id, code, code, value, automatic, endsAt, now, now] });
    }
    expect((await db.transaction((tx) => selectCheckoutPromotion(tx, input))).coupon?.id).toBe("high");
    expect((await db.transaction((tx) => selectCheckoutPromotion(tx, { ...input, code: "ONE" }))).quote.totalAmount).toBe(9500);
    await client.execute({ sql: `insert into orders(id,order_number,email,phone,subtotal_amount,total_amount,coupon_id,payment_status,
      shipping_address_json,billing_address_json,quote_hash,quote_expires_at,created_at,updated_at) values('o','O','another@example.test','0',10000,9500,'manual','pending','{}','{}','test-quote',?,?,?)`, args: [now, now, now] });
    await expect(db.transaction((tx) => selectCheckoutPromotion(tx, { ...input, code: "ONE" }))).rejects.toThrow("Bu kupon sepete uygulanamıyor.");
    await client.execute("update orders set payment_status='failed' where id='o'");
    expect((await db.transaction((tx) => selectCheckoutPromotion(tx, { ...input, code: "ONE" }))).coupon?.id).toBe("manual");
  } finally {
    client.close();
  }
});
