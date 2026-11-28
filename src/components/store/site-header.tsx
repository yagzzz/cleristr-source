"use client";

import Link from "next/link";
import { Heart, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { copy, type Locale } from "@/i18n/locale";
import { useT } from "@/i18n/client";
import { LanguageSwitch } from "@/components/preferences/language-switch";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { LogoMark } from "./logo-mark";
import { SearchPanel } from "./search-panel";
import { useStore } from "./store-provider";

type MenuItem = { id: string; label: string; href: string; target: "self" | "blank" };
type Panel = "menu" | "search" | null;

function CountBadge({ count }: { count: number }) {
  if (count < 1) return null;
  return (
    <span className="count-badge">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function SiteHeader({ menu, locale, signedIn }: { menu: MenuItem[]; locale: Locale; signedIn: boolean }) {
  // Menü ve arama aynı cam panelin içinde açılır; aynı anda yalnızca biri açık olur.
  // Panel açıldığı sayfaya bağlıdır: başka sayfaya geçilince kendiliğinden kapanır.
  const pathname = usePathname();
  const [opened, setOpened] = useState<{ panel: Panel; path: string }>({ panel: null, path: pathname });
  const panel = opened.path === pathname ? opened.panel : null;
  const setPanel = (next: Panel) => setOpened({ panel: next, path: pathname });
  const headerRef = useRef<HTMLElement>(null);
  // Çubuğun altındaki zemin: koyu işaretli bir bölümün (data-header-tone="dark") üstündeyse çubuk açık renk moduna geçer.
  const [tone, setTone] = useState<"light" | "dark">("light");

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const header = headerRef.current;
      const bar = header?.querySelector(".topbar-grid");
      if (!header || !bar) return;
      const rect = bar.getBoundingClientRect();
      // Çubuğun ortasında, çubuğun altında kalan ilk öğe bulunur.
      const under = document.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2).find((element) => !header.contains(element));
      setTone(under?.closest("[data-header-tone]")?.getAttribute("data-header-tone") === "dark" ? "dark" : "light");
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    schedule();
    // Sayfa kaydırması ve slayt (yatay) kaydırmaları dahil her kaydırmada yeniden ölçülür.
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const late = window.setTimeout(schedule, 400);
    return () => {
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      window.clearTimeout(late);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);
  const { cartCount, wishlistCount, openCart } = useStore();
  const t = copy[locale];
  const d = useT();
  const navItems = menu.filter((item) => item.href !== "/hesabim");
  // Favoriler yalnızca hesapla görüntülenir; giriş yoksa kalp giriş ekranına götürür. Kartlardaki kalp misafirde de çalışır.
  const wishlistHref = signedIn ? "/favoriler" : "/hesabim";
  const close = () => setPanel(null);
  const toggle = (next: Exclude<Panel, null>) => setPanel(panel === next ? null : next);

  useEffect(() => {
    if (!panel) return;
    const shut = () => setOpened((current) => ({ ...current, panel: null }));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") shut();
    };
    // Çubuğun dışına tıklanınca (sepet, footer, sayfa içi bağlantılar dahil) panel kapanır.
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) shut();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [panel]);

  return (
    <header ref={headerRef} className="topbar" data-tone={tone}>
      <div className="topbar-glass" data-open={panel ? "true" : "false"}>
        <div className="topbar-grid">
          <div className="flex items-center justify-start">
            <button
              type="button"
              className="icon-button"
              onClick={() => toggle("menu")}
              aria-expanded={panel === "menu"}
              aria-controls="mobile-navigation"
              aria-label={panel === "menu" ? d.header.menuClose : d.header.menuOpen}
            >
              {panel === "menu" ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>

          <Link href="/" className="topbar-logo" aria-label={d.header.homeAria}>
            <LogoMark />
          </Link>

          <div className="flex items-center justify-end">
            <button type="button" className="icon-button" onClick={() => toggle("search")} aria-expanded={panel === "search"} aria-controls="search-panel" aria-label={d.header.search}>
              <Search aria-hidden="true" />
            </button>
            <Link href={wishlistHref} className="icon-button relative hidden sm:grid" aria-label={`${d.header.wishlist}, ${wishlistCount} ${d.common.items}`}>
              <Heart aria-hidden="true" />
              <CountBadge count={wishlistCount} />
            </Link>
            <Link href="/hesabim" className="icon-button hidden sm:grid" aria-label={d.header.account}>
              <UserRound aria-hidden="true" />
            </Link>
            <button type="button" className="icon-button relative" onClick={() => { close(); openCart(); }} aria-label={`${d.header.cart}, ${cartCount} ${d.common.items}`}>
              <ShoppingBag aria-hidden="true" />
              <CountBadge count={cartCount} />
            </button>
          </div>
        </div>

        {panel === "search" ? <SearchPanel onClose={close} /> : null}

        {panel === "menu" ? (
          <nav id="mobile-navigation" className="topbar-mobile" aria-label={d.header.siteMenu}>
            <div className="mb-4 flex items-center justify-between">
              <LanguageSwitch locale={locale} label={t.language} />
              <ThemeSwitch label={t.theme} copy={t} />
            </div>
            <div className="flex flex-col">
              {navItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  target={item.target === "blank" ? "_blank" : undefined}
                  onClick={close}
                  className="topbar-menu-link"
                >
                  {item.label}
                </Link>
              ))}
              <Link href={wishlistHref} onClick={close} className="topbar-menu-link">
                {d.header.wishlist}
              </Link>
              <Link href="/hesabim" onClick={close} className="topbar-menu-link">
                {d.header.account}
              </Link>
            </div>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
