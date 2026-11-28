import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.paymentFailed, robots: { index: false, follow: false } };
}

export default async function PaymentFailurePage() {
  const t = await getT();
  return (
    <section className="notfound">
      <p className="eyebrow text-muted">{t.paymentResult.eyebrow}</p>
      <h1 className="notfound-title">{t.paymentResult.failTitle}</h1>
      <p className="notfound-text">{t.paymentResult.failText}</p>
      <div className="notfound-actions">
        <Link href="/sepet" className="primary-button">{t.paymentResult.toCart}</Link>
        <Link href="/hesabim" className="secondary-button">{t.paymentResult.toAccount}</Link>
      </div>
    </section>
  );
}
