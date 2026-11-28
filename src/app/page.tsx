import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DropVideo } from "@/components/store/drop-video";
import { HeroSlider, type HeroSlide } from "@/components/store/hero-slider";
import { ProductCard } from "@/components/store/product-card";
import { RoadStatement } from "@/components/store/road-statement";
import type { Dictionary } from "@/i18n/dictionary";
import { getT } from "@/i18n/server";
import { listCardExtras, listPublishedProducts } from "@/modules/catalog/queries";
import { getHomepageSections } from "@/modules/content/queries";

// Karşılama slaytı: "FW26 DROP 001" görselin kendisinde sprey boya; altındaki yazılar HTML (her ekranda keskin, mobilde yeniden dizilir).
function heroSlides(t: Dictionary): HeroSlide[] {
  return [
    {
      // Açılış videosu: siyah zeminde logo animasyonu; bitince FW26 slaytına geçilir.
      alt: t.home.introAlt,
      tone: "dark",
      video: {
        desktop: { mp4: "/media/hero/intro-desktop.mp4", webm: "/media/hero/intro-desktop.webm", poster: "/media/hero/intro-desktop-poster.jpg" },
        mobile: { mp4: "/media/hero/intro-mobile.mp4", webm: "/media/hero/intro-mobile.webm", poster: "/media/hero/intro-mobile-poster.jpg" },
      },
    },
    {
      src: "/media/brand/hero-drop001-graffiti.webp",
      alt: t.home.heroAlt,
      position: "62% 50%",
      className: "hero-copy-drop",
      content: (
        <>
          <p className="hc-title">{t.home.heroTitle[0]}<br />{t.home.heroTitle[1]}</p>
          <p className="hc-lead">{t.home.heroLead}</p>
          <p className="hc-sub">{t.home.heroSub}</p>
        </>
      ),
    },
  ];
}

const GRID_SIZE = 4;

export default async function Home() {
  const [products, sections, t] = await Promise.all([listPublishedProducts(), getHomepageSections(), getT()]);
  const visible = new Set(sections.map((section) => section.type));
  const featured = products.filter((product) => product.isFeatured);
  const lead = featured[0] ?? products[0];
  const productHref = lead ? `/urun/${lead.slug}` : "/magaza";
  const gridProducts = (featured.length > 0 ? featured : products).slice(0, GRID_SIZE);
  const extras = await listCardExtras(gridProducts.map((product) => product.id));
  // Katalog küçükken satır boş kalmasın: eksik yerler CLERIS kartıyla dolar, ürün eklendikçe kendiliğinden azalır.
  const soonSlots = (GRID_SIZE - (gridProducts.length % GRID_SIZE)) % GRID_SIZE;

  return (
    <>
      {visible.has("hero") ? (
        <section className="hero-banner" aria-labelledby="hero-title">
          <h1 id="hero-title" className="sr-only">{t.home.heroH1}</h1>
          <HeroSlider slides={heroSlides(t)} label={t.home.heroLabel} />
        </section>
      ) : null}

      <div className="over-hero">
        {visible.has("hero") ? (
          <div className="marquee" aria-label={t.home.marquee.join(", ")}>
            <div className="marquee-track" aria-hidden="true">
              {[0, 1].map((group) => (
                <div key={group} className="marquee-group">
                  {[...t.home.marquee, ...t.home.marquee].map((item, index) => <span key={index}>{item}</span>)}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {visible.has("brand_story") && lead ? (
          <section id="drop-001" className="drop-section" data-header-tone="dark" aria-labelledby="drop-title">
            <DropVideo src="/media/reels/0223-720.mp4" poster="/media/reels/0223-poster.jpg" label={t.home.dropVideo} />
            <div className="drop-panel">
              <p className="drop-eyebrow">{t.home.dropEyebrow}</p>
              <h2 id="drop-title" className="hero-title drop-title">{t.home.dropTitle}</h2>
              <Link href={productHref} className="primary-button button-light">{t.home.inspect}</Link>
            </div>
          </section>
        ) : null}

        {visible.has("featured_products") && products.length > 0 ? (
          <section className="site-container py-16 sm:py-24">
            <div className="section-head">
              <h2 className="section-title"><span className="season-tag">FW26</span>{t.home.newArrivals}</h2>
              <Link href="/magaza" className="see-all">{t.home.seeAll} <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">
              {gridProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  priority={index === 0}
                  images={extras.get(product.id)?.images}
                  variants={extras.get(product.id)?.variants}
                />
              ))}
              {Array.from({ length: soonSlots }, (_, index) => (
                <ComingSoonCard key={index} title={t.home.soon} note={t.home.soonNote} />
              ))}
            </div>
          </section>
        ) : null}

        <section className="road-section" aria-label={t.home.roadAria}>
          <div className="site-container">
            <RoadStatement href="/magaza" label={t.home.road} />
          </div>
        </section>
      </div>
    </>
  );
}

function ComingSoonCard({ title, note }: { title: string; note: string }) {
  return (
    <article className="group">
      <div className="soon-media">
        <span className="soon-mark" aria-hidden="true">
          <Image src="/media/brand/cleris-black.webp" alt="" fill sizes="160px" className="logo-light object-contain" />
          <Image src="/media/brand/cleris-white.webp" alt="" fill sizes="160px" className="logo-dark object-contain" />
        </span>
      </div>
      <div className="pt-3">
        <h3 className="card-name">{title}</h3>
        <p className="mt-1.5 text-sm text-muted">{note}</p>
      </div>
    </article>
  );
}
