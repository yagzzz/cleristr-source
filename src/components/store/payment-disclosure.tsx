"use client";

import { Check, ChevronDown, CreditCard, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { formatTry } from "./product-card";

export function canOpenPaytrDisclosure(input: { selected: boolean; available: boolean; priceAmount: number | null }) {
  return input.selected && input.available && input.priceAmount !== null && input.priceAmount > 0;
}

export function PaymentDisclosure({ selected, available, priceAmount, onCheckout }: { selected: boolean; available: boolean; priceAmount: number | null; onCheckout: () => void }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const t = useT();
  const ready = canOpenPaytrDisclosure({ selected, available, priceAmount });
  return <div className="payment-disclosure"><button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="payment-disclosure-trigger"><span className="flex items-center gap-2"><CreditCard size={17} /> {t.payment.how}</span><ChevronDown size={16} className={open ? "rotate-180" : ""} /></button><AnimatePresence initial={false}>{open ? <motion.div initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden"><div className="payment-disclosure-body"><div className="flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-success" /><p className="text-sm leading-6">{t.payment.cardNote}</p></div><dl className="mt-4 space-y-2 border-y border-black/10 py-4 text-sm"><div className="flex justify-between"><dt>{t.payment.productTotal}</dt><dd>{priceAmount ? formatTry(priceAmount) : t.payment.pricePending}</dd></div><div className="flex justify-between text-muted"><dt>{t.payment.shipping}</dt><dd>{t.payment.shippingAtCheckout}</dd></div></dl><ul className="mt-4 grid gap-2 text-sm text-muted"><li className="flex gap-2"><Check size={15} className="mt-0.5 text-success" /> {t.payment.confirmNote}</li><li className="flex gap-2"><Check size={15} className="mt-0.5 text-success" /> {t.payment.refundNote}</li></ul><button type="button" disabled={!ready} onClick={onCheckout} className="primary-button mt-5 w-full">{t.payment.buyNow}</button>{!ready ? <p className="mt-3 text-xs text-muted">{t.payment.needSize}</p> : null}</div></motion.div> : null}</AnimatePresence></div>;
}
