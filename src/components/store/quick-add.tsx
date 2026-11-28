"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CardVariant } from "@/modules/catalog/queries";
import { useT } from "@/i18n/client";
import { useStore } from "./store-provider";

// Kartın sağ altındaki "+": beden seçiciyi açar, seçilen beden sepete eklenir ve sepet paneli açılır.
export function QuickAdd({ productId, productName, variants, allowPreorder }: { productId: string; productName: string; variants: CardVariant[]; allowPreorder: boolean }) {
  const { addCartItem, openCart } = useStore();
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (variants.length === 0) return null;

  function add(variant: CardVariant) {
    addCartItem({ productId, variantId: variant.id, quantity: 1 });
    setOpen(false);
    openCart();
  }

  return (
    <div ref={rootRef} className="quick-add">
      {open ? (
        <div className="quick-add-panel" role="group" aria-label={t.quickAdd.group(productName)}>
          <p className="quick-add-title">{t.quickAdd.pickSize}</p>
              <div className="quick-add-sizes">
                {variants.map((variant) => {
                  const available = variant.status === "active" && (variant.stockQuantity > 0 || allowPreorder);
                  return (
                    <button key={variant.id} type="button" disabled={!available} onClick={() => add(variant)} aria-label={t.quickAdd.addSize(variant.label, available)}>
                      {variant.label}
                    </button>
                  );
                })}
              </div>
        </div>
      ) : null}
      <button type="button" className="quick-add-button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={t.quickAdd.add(productName)}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}
