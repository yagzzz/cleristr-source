import type { Metadata } from "next";
import { Search } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { getT } from "@/i18n/server";
import { listPublishedProducts } from "@/modules/catalog/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.search, robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q = "" }, t] = await Promise.all([searchParams, getT()]);
  const products = q.trim() ? await listPublishedProducts(q) : [];

  return (
    <section className="site-container min-h-[65svh] py-10 sm:py-16">
      <div className="section-head">
        <h1 className="section-title">{t.searchPage.title}</h1>
      </div>
      <form action="/arama" className="search-field max-w-3xl">
        <label htmlFor="search-query" className="sr-only">{t.searchPage.label}</label>
        <input id="search-query" name="q" defaultValue={q} autoFocus type="search" placeholder={t.searchPage.placeholder} />
        <button type="submit" aria-label={t.searchPage.submit}><Search aria-hidden="true" /></button>
      </form>

      {q.trim() ? (
        <div className="mt-10">
          <p className="mb-6 text-sm text-muted">{t.searchPage.results(q, products.length)}</p>
          {products.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          ) : (
            <div className="reviews-empty text-center">
              <p className="reviews-empty-title">{t.searchPage.empty}</p>
              <p className="text-sm text-muted">{t.searchPage.emptyNote}</p>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted">{t.searchPage.hint}</p>
      )}
    </section>
  );
}
