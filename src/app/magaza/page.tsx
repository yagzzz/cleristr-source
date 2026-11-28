import type { Metadata } from "next";
import { ProductCard } from "@/components/store/product-card";
import { listCardExtras, listPublishedProducts } from "@/modules/catalog/queries";
import { ShopDiscoveryBar } from "@/components/store/shop-discovery-bar";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.meta.shop, description: t.meta.shopDescription, alternates: { canonical: "/magaza" } };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; availability?: string; priced?: string }> }) {
  const params = await searchParams;
  const filters = {
    search: params.q?.slice(0, 80) || "",
    category: params.category?.match(/^[a-z0-9-]+$/) ? params.category : "all",
    availability: params.availability === "in_stock" ? "in_stock" as const : "all" as const,
    priced: params.priced === "1",
  };
  const [products, allProducts, t] = await Promise.all([listPublishedProducts(filters), listPublishedProducts(), getT()]);
  const extras = await listCardExtras(products.map((product) => product.id));
  const categories = [...new Map(allProducts.filter((product) => product.categorySlug && product.categoryName).map((product) => [product.categorySlug!, { slug: product.categorySlug!, label: product.categoryName! }])).values()];

  return (
    <section className="site-container py-10 sm:py-16">
      <div className="section-head">
        <h1 className="section-title"><span className="season-tag">FW26</span>{t.shop.title}</h1>
        <p className="see-all">{t.shop.count(products.length)}</p>
      </div>

      <ShopDiscoveryBar categories={categories} filters={filters} />
      <div className="mt-8">
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">
            {products.map((product, index) => <ProductCard key={product.id} product={product} priority={index < 2} images={extras.get(product.id)?.images} variants={extras.get(product.id)?.variants} />)}
          </div>
        ) : (
          <div className="reviews-empty text-center">
            <p className="reviews-empty-title">{t.shop.empty}</p>
            <p className="text-sm text-muted">{t.shop.emptyNote}</p>
          </div>
        )}
      </div>
    </section>
  );
}
