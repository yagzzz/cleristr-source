import type { Metadata } from "next";
import { WishlistPageClient } from "@/components/store/wishlist-page-client";
import { getT } from "@/i18n/server";
import { listPublishedProducts } from "@/modules/catalog/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.wishlist, robots: { index: false, follow: false } };
}

export default async function WishlistPage() {
  const [products, t] = await Promise.all([listPublishedProducts(), getT()]);
  return (
    <section className="site-container py-10 sm:py-16">
      <div className="section-head">
        <h1 className="section-title">{t.wishlistPage.title}</h1>
      </div>
      <WishlistPageClient products={products} />
    </section>
  );
}
