import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { shippingMethods } from "@/db/schema";

// Sepet panelindeki "ücretsiz kargo" çubuğu için: aktif kargo yöntemlerindeki en düşük ücretsiz kargo eşiği (kuruş).
// Admin'de tanımlı eşik yoksa null döner ve çubuk gösterilmez.
export async function getFreeShippingThreshold() {
  const rows = await db
    .select({ amount: shippingMethods.freeThresholdAmount })
    .from(shippingMethods)
    .where(and(eq(shippingMethods.isActive, true), isNotNull(shippingMethods.freeThresholdAmount)))
    .orderBy(asc(shippingMethods.freeThresholdAmount))
    .limit(1);
  const amount = rows[0]?.amount ?? null;
  return amount && amount > 0 ? amount : null;
}
