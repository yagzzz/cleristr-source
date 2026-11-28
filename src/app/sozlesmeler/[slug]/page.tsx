import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/i18n/server";

// Geçici yasal metin sayfaları: kayıt formundaki bağlantılar boşa çıkmasın diye. Gerçek metinler yayından önce eklenecek.
const SLUGS = ["uyelik-sozlesmesi", "kvkk-aydinlatma-metni", "ticari-elektronik-ileti-onayi"] as const;
type Slug = (typeof SLUGS)[number];
const isSlug = (value: string): value is Slug => (SLUGS as readonly string[]).includes(value);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [{ slug }, t] = await Promise.all([params, getT()]);
  return { title: isSlug(slug) ? t.legal[slug] : undefined, robots: { index: false, follow: false } };
}

export default async function LegalDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, t] = await Promise.all([params, getT()]);
  if (!isSlug(slug)) notFound();
  return (
    <section className="auth-page">
      <div className="auth-box">
        <h1 className="auth-title">{t.legal[slug]}</h1>
        <p className="mt-6 text-center text-sm leading-6 text-muted">{t.legal.placeholder}</p>
      </div>
    </section>
  );
}
