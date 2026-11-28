import { NextResponse } from "next/server";
import { listPublishedProducts } from "@/modules/catalog/queries";

const MAX_RESULTS = 8;

// Üst çubuktaki arama paneli için: yalnızca yayınlanmış ürünlerin kart bilgisi döner.
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80) || "";
  if (query.length < 2) return NextResponse.json({ results: [] });

  const products = await listPublishedProducts({ search: query });
  const results = products.slice(0, MAX_RESULTS).map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    imageUrl: product.imageUrl,
    imageAlt: product.imageAlt,
    priceAmount: product.priceAmount,
    compareAtAmount: product.compareAtAmount,
  }));
  return NextResponse.json({ results }, { headers: { "cache-control": "no-store" } });
}
