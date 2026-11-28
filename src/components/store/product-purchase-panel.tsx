"use client";

import Image from "next/image";
import { Heart, Ruler, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatTry } from "./product-card";
import { PaymentDisclosure } from "./payment-disclosure";
import { useT } from "@/i18n/client";
import { useStore } from "./store-provider";

type Variant = {
  id: string;
  name: string;
  sku: string;
  priceAmount: number | null;
  stockQuantity: number;
  status: "active" | "disabled" | "out_of_stock";
  attributeValue: string | null;
};

// Kartlardakiyle aynı eşik: stok bu sayının altındaysa "Sınırlı sayıda" görünür.
const LIMITED_STOCK_MAX = 50;

export function ProductPurchasePanel({
  product,
  variants,
}: {
  product: {
    id: string;
    name: string;
    sku: string;
    priceAmount: number | null;
    compareAtAmount: number | null;
    allowPreorder: boolean;
    stockQuantity: number;
    imageUrl: string | null;
    colorName: string | null;
  };
  variants: Variant[];
}) {
  const { addCartItem, openCart, toggleWishlist, wishlistProductIds } = useStore();
  const router = useRouter();
  const t = useT();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const selected = variants.find((variant) => variant.id === selectedId) ?? null;
  const price = selected?.priceAmount ?? product.priceAmount;
  const priced = price !== null && price > 0;
  const canBuy = (variant: Variant) => variant.status === "active" && (variant.stockQuantity > 0 || product.allowPreorder);
  const available = Boolean(selected && priced && canBuy(selected));
  const anyAvailable = priced && variants.some(canBuy);
  const limited = product.stockQuantity > 0 && product.stockQuantity <= LIMITED_STOCK_MAX;
  const inWishlist = wishlistProductIds.includes(product.id);
  const buttonLabel = !priced ? t.pdp.preparing : !anyAvailable ? t.pdp.outOfStock : !selected ? t.pdp.selectSize : available ? t.pdp.addToCart : t.pdp.sizeOut;

  function addToCart() {
    if (!selected || !available) return;
    addCartItem({ productId: product.id, variantId: selected.id, quantity: 1 });
    setMessage("");
    openCart();
  }

  function startCheckout() {
    if (!selected || !available) return;
    addCartItem({ productId: product.id, variantId: selected.id, quantity: 1 });
    router.push("/checkout");
  }

  return (
    <div className="pdp-panel">
      <h1 className="pdp-title">{product.name}</h1>
      <p className="pdp-sku">CLERIS · {product.sku}</p>

      <div className="pdp-price">
        {priced ? (
          <>
            {product.compareAtAmount && product.compareAtAmount > price! ? <span className="pdp-compare">{formatTry(product.compareAtAmount)}</span> : null}
            <span className="pdp-current">{formatTry(price!)}</span>
          </>
        ) : (
          <span className="pdp-current text-muted">{t.common.priceSoon}</span>
        )}
        {limited ? <span className="card-limited"><span className="card-limited-dot" aria-hidden="true" />{t.common.limited}</span> : null}
      </div>

      <div className="pdp-block">
        <div className="pdp-label-row">
          <span className="pdp-label">{t.pdp.sizeLabel}</span>
          <button type="button" className="pdp-link" onClick={() => setMessage(t.pdp.sizeGuideSoon)}><Ruler aria-hidden="true" /> {t.pdp.sizeGuide}</button>
        </div>
        <div className="pdp-sizes" role="radiogroup" aria-label={t.pdp.sizeGroup}>
          {variants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              role="radio"
              aria-checked={selectedId === variant.id}
              disabled={!canBuy(variant)}
              onClick={() => {
                setSelectedId(variant.id);
                setMessage("");
              }}
              className="pdp-size"
            >
              {variant.attributeValue || variant.name}
            </button>
          ))}
        </div>
      </div>

      {product.colorName ? (
        <div className="pdp-block">
          <span className="pdp-label">{t.pdp.color}</span>
          <div className="mt-2 flex items-center gap-3">
            <span className="pdp-swatch" aria-hidden="true">
              {product.imageUrl ? <Image src={product.imageUrl} alt="" fill sizes="40px" className="object-cover object-top" /> : null}
            </span>
            <span className="text-sm">{product.colorName}</span>
          </div>
        </div>
      ) : null}

      <div className="pdp-actions">
        <button type="button" className="pdp-add" disabled={!available} onClick={addToCart}>
          <ShoppingBag aria-hidden="true" />
          {buttonLabel}
        </button>
        <button type="button" className="pdp-wish" onClick={() => toggleWishlist(product.id)} aria-pressed={inWishlist} aria-label={inWishlist ? t.common.wishlistRemove : t.common.wishlistAdd}>
          <Heart aria-hidden="true" className={inWishlist ? "fill-current" : ""} />
        </button>
      </div>

      <PaymentDisclosure selected={Boolean(selected)} available={available} priceAmount={price} onCheckout={startCheckout} />

      <p className="mt-3 min-h-5 text-sm text-muted" aria-live="polite">{message}</p>
    </div>
  );
}
