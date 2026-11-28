import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { CheckoutClient } from "@/components/store/checkout-client";
import { db } from "@/db/client";
import { shippingMethods } from "@/db/schema";
import { getCartCatalog } from "@/modules/catalog/queries";
import { getCurrentUser } from "@/modules/auth/session";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.checkout, robots: { index: false, follow: false } };
}

export default async function CheckoutPage() {
  // Satın alma hesapla yapılır; giriş yoksa giriş ekranına, giriş sonrası buraya geri dönülür.
  if (!(await getCurrentUser())) redirect("/hesabim/giris?next=/checkout");
  const [catalog, methods] = await Promise.all([
    getCartCatalog(),
    db
      .select({
        id: shippingMethods.id,
        name: shippingMethods.name,
        description: shippingMethods.description,
        basePriceAmount: shippingMethods.basePriceAmount,
        freeThresholdAmount: shippingMethods.freeThresholdAmount,
        estimatedMinDays: shippingMethods.estimatedMinDays,
        estimatedMaxDays: shippingMethods.estimatedMaxDays,
      })
      .from(shippingMethods)
      .where(eq(shippingMethods.isActive, true))
      .orderBy(asc(shippingMethods.sortOrder)),
  ]);
  return <CheckoutClient catalog={catalog} shippingMethods={methods} />;
}
