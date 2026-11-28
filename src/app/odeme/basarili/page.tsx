import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.paymentResult, robots: { index: false, follow: false } };
}

export default async function PaymentSuccessPage() {
  const t = await getT();
  return (
    <section className="notfound">
      <p className="eyebrow text-muted">{t.paymentResult.eyebrow}</p>
      <h1 className="notfound-title">{t.paymentResult.successTitle}</h1>
      <p className="notfound-text">{t.paymentResult.successText}</p>
      <div className="notfound-actions"><Link href="/hesabim" className="primary-button">{t.paymentResult.toAccount}</Link></div>
    </section>
  );
}
