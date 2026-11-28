"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef } from "react";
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
  compareAtAmount: number | null;
  fallbackCompareAtAmount: number | null;
  imageUrl: string | null;
  imageAlt: string | null;
};

// Sağdan açılan sepet paneli (Void düzeni). Tutarlar yalnızca gösterim içindir; ödeme öncesi sunucu yeniden hesaplar.
export function CartDrawer({ catalog, freeShippingThreshold }: { catalog: CatalogItem[]; freeShippingThreshold: number | null }) {
  const { cartItems, cartOpen, closeCart, setCartQuantity, removeCartItem } = useStore();
  const closeRef = useRef<HTMLButtonElement>(null);
  const t = useT();

  const entries = cartItems
    .map((item) => ({ item, product: catalog.find((entry) => entry.variantId === item.variantId) }))
    .filter((entry): entry is { item: (typeof cartItems)[number]; product: CatalogItem } => Boolean(entry.product));
  const total = entries.reduce((sum, { item, product }) => sum + (product.priceAmount ?? product.fallbackPriceAmount ?? 0) * item.quantity, 0);
  const remaining = freeShippingThreshold ? Math.max(0, freeShippingThreshold - total) : null;

  useEffect(() => {
    if (!cartOpen) return;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeCart();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [cartOpen, closeCart]);

  return (
    <div className="drawer-root" data-open={cartOpen ? "true" : "false"} aria-hidden={!cartOpen}>
      <div className="drawer-backdrop" onClick={closeCart} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title" inert={!cartOpen}>
        <header className="drawer-head">
          <h2 id="cart-drawer-title" className="drawer-title">{t.cart.title}</h2>
          <button ref={closeRef} type="button" className="icon-button" onClick={closeCart} aria-label={t.cart.close}><X aria-hidden="true" /></button>
        </header>

        {remaining !== null && entries.length > 0 ? (
          <div className="drawer-shipping">
            <p>{remaining > 0 ? <>{t.cart.freeShippingPrefix}<strong>{formatTry(remaining)}</strong>{t.cart.freeShippingSuffix}</> : <strong>{t.cart.freeShippingDone}</strong>}</p>
            <span className="drawer-progress"><span style={{ width: `${Math.min(100, (total / freeShippingThreshold!) * 100)}%` }} /></span>
          </div>
        ) : null}

        {entries.length === 0 ? (
          <div className="drawer-empty">
            <p className="drawer-title">{t.cart.empty}</p>
            <p className="text-sm text-muted">{t.cart.emptyNote}</p>
            <Link href="/magaza" className="primary-button" onClick={closeCart}>{t.cart.startShopping}</Link>
          </div>
        ) : (
          <ul className="drawer-items">
            {entries.map(({ item, product }) => {
              const price = product.priceAmount ?? product.fallbackPriceAmount;
              const compare = product.compareAtAmount ?? product.fallbackCompareAtAmount;
              return (
                <li key={item.variantId} className="drawer-item">
                  <Link href={`/urun/${product.productSlug}`} className="drawer-thumb" onClick={closeCart}>
                    {product.imageUrl ? <Image src={product.imageUrl} alt={product.imageAlt || product.productName} fill sizes="80px" className="object-contain" /> : null}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/urun/${product.productSlug}`} className="drawer-name" onClick={closeCart}>{product.productName}</Link>
                    <p className="drawer-variant">{product.variantName}</p>
                    <p className="drawer-price">
                      {price && compare && compare > price ? <span className="drawer-compare">{formatTry(compare)}</span> : null}
                      <span>{price ? formatTry(price) : t.common.priceSoon}</span>
                    </p>
                    <div className="drawer-qty">
                      {item.quantity > 1 ? (
                        <button type="button" onClick={() => setCartQuantity(item.variantId, item.quantity - 1)} aria-label={t.cart.decrease}><Minus aria-hidden="true" /></button>
                      ) : (
                        <button type="button" onClick={() => removeCartItem(item.variantId)} aria-label={t.cart.remove(product.productName)}><Trash2 aria-hidden="true" /></button>
                      )}
                      <span aria-live="polite">{item.quantity}</span>
                      <button type="button" onClick={() => setCartQuantity(item.variantId, item.quantity + 1)} aria-label={t.cart.increase}><Plus aria-hidden="true" /></button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {entries.length > 0 ? (
          <footer className="drawer-foot">
            <div className="drawer-total"><span>{t.cart.total}</span><strong>{formatTry(total)}</strong></div>
            <Link href="/checkout" className="drawer-buy" onClick={closeCart}>{t.cart.buy}</Link>
            <Link href="/sepet" className="drawer-go" onClick={closeCart}>{t.cart.goToCart}</Link>
          </footer>
        ) : null}
      </aside>
    </div>
  );
}
