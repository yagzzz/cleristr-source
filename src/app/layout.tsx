import type { Metadata } from "next";
import { Instrument_Sans, Montserrat } from "next/font/google";
import "./globals.css";
import { StoreChrome } from "@/components/store/store-chrome";
import { SiteHeader } from "@/components/store/site-header";
import { SiteFooter } from "@/components/store/site-footer";
import { AnnouncementRibbon } from "@/components/store/announcement-ribbon";
import { CookieConsent } from "@/components/preferences/cookie-consent";
import { FeedbackWidget } from "@/components/feedback/feedback-widget";
import { copy } from "@/i18n/locale";
import { getLocale, getT } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/client";
import { dictionary } from "@/i18n/dictionary";
import { getActiveTopAnnouncement, getMenu } from "@/modules/content/queries";
import { CartDrawer } from "@/components/store/cart-drawer";
import { FooterSnap } from "@/components/store/footer-snap";
import { getCurrentUser } from "@/modules/auth/session";
import { getCartCatalog } from "@/modules/catalog/queries";
import { getFreeShippingThreshold } from "@/modules/pricing/free-shipping";

const instrumentSans = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-instrument",
});

// Yalnızca karşılama slaytındaki yazılar için; sitenin geri kalanı Instrument Sans kullanır.
const montserrat = Montserrat({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "700", "800"], display: "swap", variable: "--font-montserrat" });

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getT()]);
  return {
  metadataBase: new URL(process.env.APP_URL || "https://cleristr.com"),
  title: {
    default: "CLERISTR",
    template: "%s | CLERISTR",
  },
  description: t.meta.description,
  applicationName: "CLERISTR",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: locale === "en" ? "en_GB" : "tr_TR",
    siteName: "CLERISTR",
    title: "CLERISTR",
    description: t.meta.description,
    images: ["/media/brand/cleris-black.webp"],
  },
  robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [menu, announcement, locale, user, cartCatalog, freeShippingThreshold] = await Promise.all([
    getMenu("header"),
    getActiveTopAnnouncement(),
    getLocale(),
    getCurrentUser(),
    getCartCatalog(),
    getFreeShippingThreshold(),
  ]);

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "CLERIS",
    url: "https://cleristr.com",
    logo: "https://cleristr.com/media/brand/cleris-black.webp",
  };

  return (
    <html lang={locale} className={`${instrumentSans.variable} ${montserrat.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var p=localStorage.getItem('cleris_theme');var t=p==='dark'?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}" }} />
      </head>
      <body>
        <LocaleProvider locale={locale}>
        <a href="#main-content" className="skip-link">{dictionary[locale].common.skipToContent}</a>
        <StoreChrome trackMarketingCart={Boolean(user?.emailVerifiedAt && user.marketingEmailOptIn && user.role === "customer")} before={<>
          {announcement ? <AnnouncementRibbon announcement={announcement} /> : null}
          <SiteHeader menu={menu} locale={locale} signedIn={Boolean(user)} />
        </>} after={<>
          <SiteFooter feedback={<FeedbackWidget copy={copy[locale]} />} />
          <CartDrawer catalog={cartCatalog} freeShippingThreshold={freeShippingThreshold} />
          <FooterSnap />
          <CookieConsent copy={copy[locale]} />
        </>}>{children}</StoreChrome>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema).replace(/</g, "\\u003c") }}
        />
        </LocaleProvider>
      </body>
    </html>
  );
}
