import Link from "next/link";
import { getT } from "@/i18n/server";

// Markalı 404 sayfası.
export default async function NotFound() {
  const t = await getT();
  return (
    <section className="notfound">
      <p className="notfound-code" aria-hidden="true">404</p>
      <h1 className="notfound-title">{t.notFound.title}</h1>
      <p className="notfound-text">{t.notFound.text}</p>
      <div className="notfound-actions">
        <Link href="/" className="primary-button">{t.common.home}</Link>
        <Link href="/magaza" className="secondary-button">{t.common.shop}</Link>
      </div>
    </section>
  );
}
