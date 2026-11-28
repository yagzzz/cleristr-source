"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useT } from "@/i18n/client";
import { formatTry } from "./product-card";
import { useStore } from "./store-provider";

type CatalogItem = {
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  variantName: string;
  priceAmount: number | null;
  fallbackPriceAmount: number | null;
  stockQuantity: number;
  status: "active" | "disabled" | "out_of_stock";
  allowPreorder: boolean;
  imageUrl: string | null;
  imageAlt: string | null;
};

export function CartPageClient({ catalog }: { catalog: CatalogItem[] }) {
  const { cartItems, removeCartItem, setCartQuantity } = useStore();
  const t = useT();
  const entries = cartItems.map((item) => ({ item, catalog: catalog.find((entry) => entry.variantId === item.variantId) })).filter((entry): entry is { item: typeof cartItems[number]; catalog: CatalogItem } => Boolean(entry.catalog));
  const subtotal = entries.reduce((sum, entry) => {
    const price = entry.catalog.priceAmount ?? entry.catalog.fallbackPriceAmount ?? 0;
    return sum + price * entry.item.quantity;
  }, 0);
  const canCheckout = entries.length > 0 && entries.every((entry) => {
    const price = entry.catalog.priceAmount ?? entry.catalog.fallbackPriceAmount;
    return price !== null && price > 0 && entry.catalog.status === "active" && (entry.catalog.stockQuantity >= entry.item.quantity || entry.catalog.allowPreorder);
  });

  if (entries.length === 0) {
    return (
      <>
        <div className="section-head"><h1 className="section-title">{t.cartPage.title}</h1></div>
        <div className="reviews-empty text-center">
          <p className="reviews-empty-title">{t.cart.empty}</p>
          <p className="text-sm text-muted">{t.cartPage.emptyNote}</p>
          <Link href="/magaza" className="primary-button mx-auto mt-4 w-fit">{t.common.goToShop}</Link>
        </div>
      </>
    );
  }

  return (
    <>
    <div className="section-head"><h1 className="section-title">{t.cartPage.title}</h1></div>
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
        {entries.map(({ item, catalog: product }) => {
          const price = product.priceAmount ?? product.fallbackPriceAmount;
          return (
            <article key={item.variantId} className="grid grid-cols-[6rem_1fr] gap-4 py-5 sm:grid-cols-[8rem_1fr_auto]">
              <Link href={`/urun/${product.productSlug}`} className="relative aspect-[3/4] overflow-hidden bg-white">
                {product.imageUrl ? <Image src={product.imageUrl} alt={product.imageAlt || product.productName} fill sizes="128px" className="object-contain" /> : null}
              </Link>
              <div>
                <Link href={`/urun/${product.productSlug}`} className="font-bold underline-offset-4 hover:underline">{product.productName}</Link>
                <p className="mt-1 text-sm text-muted">{t.cartPage.size}: {product.variantName}</p>
                <p className="mt-2 text-sm font-semibold">{price ? formatTry(price) : t.common.priceSoon}</p>
                <div className="drawer-qty float-none mt-4">
                  <button type="button" onClick={() => setCartQuantity(item.variantId, item.quantity - 1)} aria-label={t.cart.decrease}><Minus aria-hidden="true" /></button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button type="button" onClick={() => setCartQuantity(item.variantId, item.quantity + 1)} aria-label={t.cart.increase}><Plus aria-hidden="true" /></button>
                </div>
              </div>
              <div className="col-start-2 flex items-end justify-between gap-4 sm:col-start-auto sm:flex-col sm:items-end">
                <p className="font-bold">{price ? formatTry(price * item.quantity) : "—"}</p>
                <button type="button" onClick={() => removeCartItem(item.variantId)} className="inline-flex items-center gap-2 text-sm text-muted hover:text-danger"><Trash2 size={16} aria-hidden="true" /> {t.cartPage.remove}</button>
              </div>
            </article>
          );
        })}
      </div>

      <aside className="h-fit border border-[var(--line)] p-6">
        <h2 className="text-lg font-semibold">{t.cartPage.summary}</h2>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between"><dt>{t.cartPage.subtotal}</dt><dd>{subtotal > 0 ? formatTry(subtotal) : "—"}</dd></div>
          <div className="flex justify-between text-muted"><dt>{t.payment.shipping}</dt><dd>{t.payment.shippingAtCheckout}</dd></div>
          <div className="flex justify-between border-t border-[var(--line)] pt-4 text-base font-bold"><dt>{t.cart.total}</dt><dd>{subtotal > 0 ? formatTry(subtotal) : "—"}</dd></div>
        </dl>
        <Link href={canCheckout ? "/checkout" : "#"} aria-disabled={!canCheckout} className={`primary-button mt-6 w-full ${canCheckout ? "" : "pointer-events-none opacity-50"}`}>
          {t.cartPage.proceed}
        </Link>
        {!canCheckout ? <p className="mt-3 text-xs leading-5 text-muted">{t.cartPage.cannotCheckout}</p> : null}
      </aside>
    </div>
    </>
  );
}
