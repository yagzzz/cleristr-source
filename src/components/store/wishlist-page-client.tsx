"use client";

import Link from "next/link";
import { useT } from "@/i18n/client";
import { ProductCard, type ProductCardData } from "./product-card";
import { useStore } from "./store-provider";

export function WishlistPageClient({ products }: { products: ProductCardData[] }) {
  const { wishlistProductIds } = useStore();
  const t = useT();
  const wished = products.filter((product) => wishlistProductIds.includes(product.id));

  if (wished.length === 0) {
    return (
      <div className="reviews-empty text-center">
        <p className="reviews-empty-title">{t.wishlistPage.empty}</p>
        <p className="text-sm text-muted">{t.wishlistPage.emptyNote}</p>
        <Link href="/magaza" className="primary-button mx-auto mt-4 w-fit">{t.common.goToShop}</Link>
      </div>
    );
  }

  return <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">{wished.map((product) => <ProductCard key={product.id} product={product} />)}</div>;
}
