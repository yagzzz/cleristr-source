import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductShowcase } from "@/components/store/product-showcase";
import { ProductPurchasePanel } from "@/components/store/product-purchase-panel";
import { ProductReviews } from "@/components/store/product-reviews";
import { CardSwipe } from "@/components/store/card-swipe";
import { getCurrentUser } from "@/modules/auth/session";
import { getProductBySlug } from "@/modules/catalog/queries";
import { getReviewSummary } from "@/modules/reviews/queries";
import { getT } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: (await getT()).meta.productNotFound };
  return {
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.shortDescription || undefined,
    alternates: { canonical: `/urun/${product.slug}` },
    openGraph: {
      type: "website",
      title: product.seoTitle || product.name,
      description: product.seoDescription || product.shortDescription || undefined,
      images: product.imageUrl ? [product.imageUrl] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [reviewSummary, user, t] = await Promise.all([getReviewSummary(product.id), getCurrentUser(), getT()]);
  const galleryImages = product.media.filter((item) => item.type === "image");
  const showcaseImages = product.imageUrl
    ? [{ id: "main", url: product.imageUrl, altText: product.imageAlt }, ...galleryImages.filter((item) => item.url !== product.imageUrl)]
    : galleryImages;
  const details = Array.isArray(product.details)
    ? (product.details as Array<{ label: string; value: string }>)
    : [];
  const videos = product.media.filter((item) => item.type === "video");
  const legacyStoryUrls = product.id === "product_baggy_esofman" ? ["/media/reels/0221-720.mp4", "/media/reels/0223-720.mp4"] : [];
  const storyVideos = legacyStoryUrls.map((url) => videos.find((item) => item.url === url));
  const galleryVideos = videos.filter((item) => !legacyStoryUrls.includes(item.url));
  const colorName = details.find((detail) => detail.label === "Renk")?.value ?? null;
  const storyCards = [
    { id: "form", eyebrow: "", title: "FORM", description: product.shortDescription || t.pdp.storyForm, imageUrl: product.imageUrl },
    { id: "detail", eyebrow: "", title: "DETAIL", description: t.pdp.storyDetail, videoUrl: storyVideos[1]?.url, imageUrl: product.imageUrl },
    { id: "move", eyebrow: "", title: "MOVE", description: t.pdp.storyMove, videoUrl: storyVideos[0]?.url, imageUrl: product.imageUrl },
  ];

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    brand: product.brandName ? { "@type": "Brand", name: product.brandName } : undefined,
    image: product.imageUrl ? [`${process.env.APP_URL || "https://cleristr.com"}${product.imageUrl}`] : undefined,
    description: product.shortDescription || product.description,
    offers:
      product.priceAmount && product.priceAmount > 0
        ? {
            "@type": "Offer",
            priceCurrency: "TRY",
            price: (product.priceAmount / 100).toFixed(2),
            availability:
              product.stockQuantity > 0 || product.allowPreorder
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            url: `${process.env.APP_URL || "https://cleristr.com"}/urun/${product.slug}`,
          }
        : undefined,
  };

  return (
    <>
      <div className="site-container py-5 text-xs text-muted">
        <nav aria-label={t.common.breadcrumb} className="flex items-center gap-2">
          <Link href="/">{t.common.home}</Link><span aria-hidden="true">/</span>
          <Link href="/magaza">{t.common.shop}</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
      </div>

      <section className="site-container pdp">
        <ProductShowcase images={showcaseImages} videos={galleryVideos} productName={product.name} />
        <div className="pdp-side">
          <ProductPurchasePanel
            product={{ ...product, colorName }}
            variants={product.variants}
          />

          <div className="pdp-info">
            <details>
              <summary>{t.pdp.details}</summary>
              {product.description ? <p className="pdp-description">{product.description}</p> : null}
              {details.length > 0 ? (
                <ul className="pdp-tags" aria-label={t.pdp.features}>
                  {details.map((detail) => (
                    <li key={detail.label}><span>{detail.label}</span>{detail.value}</li>
                  ))}
                </ul>
              ) : null}
            </details>
          </div>
        </div>
      </section>

      <ProductReviews summary={reviewSummary} slug={product.slug} signedIn={Boolean(user)} />

      <div className="site-container pb-16"><CardSwipe cards={storyCards} /></div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, "\\u003c") }} />
    </>
  );
}
