import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.newsletter, robots: { index: false, follow: false } };
}

export default async function NewsletterResultPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status }, t] = await Promise.all([searchParams, getT()]);
  const ok = status === "ok";
  return (
    <section className="notfound">
      <h1 className="notfound-title">{ok ? t.newsletter.okTitle : t.newsletter.failTitle}</h1>
      <p className="notfound-text">{ok ? t.newsletter.okText : t.newsletter.failText}</p>
      <div className="notfound-actions"><Link href="/" className="primary-button">{t.newsletter.home}</Link></div>
    </section>
  );
}
