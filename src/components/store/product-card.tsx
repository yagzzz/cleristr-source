"use client";

import Link from "next/link";
import { useT } from "@/i18n/client";
import type { CardImage, CardVariant } from "@/modules/catalog/queries";
import { CardMedia } from "./card-media";
import { QuickAdd } from "./quick-add";
import { WishlistButton } from "./wishlist-button";

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  priceAmount: number | null;
  compareAtAmount: number | null;
  stockQuantity: number;
  allowPreorder: boolean;
  imageUrl: string | null;
  imageAlt: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  categoryName: string | null;
  brandName: string | null;
};

// Stok bu sayının altındaysa kartta "Sınırlı sayıda" görünür; ibare gerçek stok verisine bağlıdır.
const LIMITED_STOCK_MAX = 50;

export function formatTry(amount: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

export function ProductCard({
  product,
  priority = false,
  images = [],
  variants = [],
}: {
  product: ProductCardData;
  priority?: boolean;
  images?: CardImage[];
  variants?: CardVariant[];
}) {
  const t = useT();
  const href = `/urun/${product.slug}`;
  const priced = product.priceAmount !== null && product.priceAmount > 0;
  const onSale = priced && product.compareAtAmount !== null && product.compareAtAmount > product.priceAmount!;
  const limited = product.stockQuantity > 0 && product.stockQuantity <= LIMITED_STOCK_MAX;
  const gallery = images.length > 0 ? images : product.imageUrl ? [{ url: product.imageUrl, alt: product.imageAlt }] : [];

  return (
    <article className="group">
      <div className="product-card-media">
        <CardMedia href={href} images={gallery} name={product.name} priority={priority} />
        <WishlistButton productId={product.id} className="card-wish absolute right-1 top-1 text-[#111]" />
        {priced ? <QuickAdd productId={product.id} productName={product.name} variants={variants} allowPreorder={product.allowPreorder} /> : null}
      </div>
      <div className="pt-3">
        <h3 className="card-name">
          <Link href={href} className="underline-offset-4 hover:underline">{product.name}</Link>
        </h3>
        {priced ? (
          <div className="mt-1.5">
            <p className="card-price">{formatTry(product.priceAmount!)}</p>
            {onSale ? <p className="card-compare">{formatTry(product.compareAtAmount!)}</p> : null}
          </div>
        ) : (
          <p className="mt-1.5 text-sm text-muted">{t.common.priceSoon}</p>
        )}
        {/* Renk varyantı henüz yok; renk seçenekleri eklendiğinde bu satır sayıya döner. */}
        <p className="card-meta">
          {t.common.oneColor}
          {limited ? <span className="card-limited"><span className="card-limited-dot" aria-hidden="true" />{t.common.limited}</span> : null}
        </p>
      </div>
    </article>
  );
}
