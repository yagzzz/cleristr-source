import type { Metadata } from "next";
import { CartPageClient } from "@/components/store/cart-page-client";
import { getT } from "@/i18n/server";
import { getCartCatalog } from "@/modules/catalog/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.cart, robots: { index: false, follow: false } };
}

export default async function CartPage() {
  const catalog = await getCartCatalog();
  return <section className="site-container py-10 sm:py-16"><CartPageClient catalog={catalog} /></section>;
}
