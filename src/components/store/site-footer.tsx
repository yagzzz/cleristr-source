import Image from "next/image";
import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";

// Renkleri sitenin tersidir ve içeriğin arkasında sabit durur; sayfa sonunda içerik kalkar, footer perde gibi açılır.
export async function SiteFooter({ feedback }: { feedback?: React.ReactNode }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const columns = [
    {
      title: t.footer.shopping,
      links: [
        { href: "/magaza", label: t.common.shop },
        { href: "/#drop-001", label: "Drop 001" },
        { href: "/arama", label: t.footer.search },
      ],
    },
    {
      title: t.footer.account,
      links: [
        { href: "/hesabim", label: t.footer.myAccount },
        { href: "/favoriler", label: t.footer.wishlist },
        { href: "/sepet", label: t.footer.cart },
        { href: "/iletisim", label: locale === "en" ? "Contact" : "İletişim" },
      ],
    },
  ];
  return (
    <footer className="site-footer">
      <div className="site-container">
        <Link href="/magaza" className="footer-statement" data-road-target>
          <span>{t.footer.statement}</span>
          <ArrowUpRight className="footer-statement-arrow" aria-hidden="true" />
        </Link>
      </div>

      <div className="site-container grid gap-8 pb-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto] lg:items-start">
        <Link href="/" className="footer-logo" aria-label={t.header.homeAria}>
          <Image src="/media/brand/cleris-white.webp" alt="CLERIS" fill sizes="160px" className="footer-logo-on-dark object-contain object-left" />
          <Image src="/media/brand/cleris-black.webp" alt="" fill sizes="160px" className="footer-logo-on-light object-contain object-left" aria-hidden="true" />
        </Link>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="footer-heading">{column.title}</h2>
            <ul className="flex flex-col gap-2">
              {column.links.map((link) => (
                <li key={link.href}><Link href={link.href} className="footer-link">{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="lg:text-right">
          <a href="#" className="footer-top">{t.footer.backToTop} <ArrowUp size={14} aria-hidden="true" /></a>
        </div>
      </div>

      <div className="footer-bar">
        <div className="site-container flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="footer-bar-text">© {new Date().getFullYear()} CLERIS · {t.footer.country} · Drop 001 · FW26</span>
          {feedback ? <div className="footer-feedback">{feedback}</div> : null}
        </div>
      </div>
    </footer>
  );
}
