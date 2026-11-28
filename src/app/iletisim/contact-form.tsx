"use client";

import { useActionState } from "react";
import { submitSupportRequest } from "./actions";

const copy = {
  tr: { name: "Ad soyad", email: "E-posta", subject: "Konu", message: "Mesajın", send: "Talep gönder", sending: "Gönderiliyor…",
    ok: "Talebini aldık. Yazdığın e-posta adresi üzerinden sana döneceğiz.",
    invalid: "Tüm alanları kontrol et ve geçerli bir e-posta adresi gir.",
    limited: "Kısa sürede çok fazla talep gönderildi. Daha sonra tekrar dene.",
    failed: "Talep kaydedilemedi. Tekrar dene veya destek adresimize yaz.",
    note: "Bilgilerini yalnızca destek talebini yanıtlamak için kullanıyoruz. Şifre veya kart bilgisi yazma.",
  },
  en: { name: "Full name", email: "Email", subject: "Subject", message: "Your message", send: "Send request", sending: "Sending…",
    ok: "We received your request. We'll reply to the email address you provided.",
    invalid: "Check all fields and enter a valid email address.",
    limited: "Too many requests. Please try again later.",
    failed: "We couldn't save your request. Try again or email support.",
    note: "We use your details to respond to your request. Please don't include passwords or card details.",
  },
};

export function ContactForm({ locale }: { locale: "tr" | "en" }) {
  const t = copy[locale];
  const [state, action, pending] = useActionState(submitSupportRequest, {});
  const input = "w-full rounded-none border border-current/25 bg-transparent px-3 py-2 focus-visible:outline focus-visible:outline-2";
  if (state.result === "ok") return <p role="status" className="border border-current/20 p-4">{t.ok}</p>;

  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-1 text-sm font-semibold">{t.name}<input className={input} name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t.email}<input className={input} name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t.subject}<input className={input} name="subject" required minLength={3} maxLength={120} /></label>
      <label className="grid gap-1 text-sm font-semibold">{t.message}<textarea className={input} name="message" rows={6} required minLength={10} maxLength={4000} /></label>
      <div hidden><label>Website<input name="website" autoComplete="off" tabIndex={-1} /></label></div>
      <p className="text-xs opacity-75">{t.note}</p>
      <button type="submit" disabled={pending} className="justify-self-start border border-current px-5 py-2 font-bold hover:opacity-75 disabled:opacity-50">{pending ? t.sending : t.send}</button>
      {state.result && <p role="alert" className="text-sm font-semibold">{t[state.result]}</p>}
    </form>
  );
}
