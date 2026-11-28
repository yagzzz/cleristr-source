import { desc, like, or } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db/client";
import { products } from "@/db/schema";
import { getAdminViewer } from "../viewer";
import { Field, Select } from "../fields";
import { createGrouping } from "./actions";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { permissions } = await getAdminViewer("products.read");
  const input = await searchParams;
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const page = Math.min(10000, Math.max(1, Number.parseInt(input.page ?? "1", 10) || 1));
  const rows = await db.select().from(products)
    .where(q ? or(like(products.name, `%${q}%`), like(products.sku, `%${q}%`)) : undefined)
    .orderBy(desc(products.createdAt), desc(products.id)).limit(31).offset((page - 1) * 30);
  return <main className="site-container py-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl font-black">Ürünler</h1>
      {permissions.has("products.update") && <div className="flex gap-2"><Link className="secondary-button" href="/admin/media">Medya</Link><Link className="primary-button" href="/admin/products/new">Yeni ürün</Link></div>}
    </div>
    <form className="mb-5 flex gap-3"><input className="admin-input" name="q" aria-label="Ürün ara" defaultValue={q} placeholder="Ürün adı veya SKU" /><button className="secondary-button">Ara</button></form>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr>{["Ürün", "SKU", "Yayın durumu"].map((name) => <th scope="col" key={name} className="p-3">{name}</th>)}</tr></thead>
      <tbody>{rows.slice(0, 30).map((product) => <tr key={product.id} className="border-t border-black/15">
        <td className="p-3"><Link href={`/admin/products/${product.id}`} className="underline">{product.name}</Link></td>
        <td className="p-3">{product.sku}</td><td className="p-3">{product.status}</td>
      </tr>)}</tbody>
    </table></div>
    {!rows.length && <p className="my-5">Ürün bulunamadı.</p>}
    <div className="my-5 flex gap-4">{page > 1 && <Link href={{ query: { q, page: page - 1 } }}>Önceki</Link>}
      {rows.length > 30 && <Link href={{ query: { q, page: page + 1 } }}>Sonraki</Link>}</div>
    {permissions.has("products.update") && <details className="mt-8 border border-black/15 p-4">
      <summary className="cursor-pointer font-bold">Kategori veya koleksiyon ekle</summary>
      <form action={createGrouping} className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Ad" name="name" required /><Field label="Adres kısa adı" name="slug" required placeholder="yeni-kategori" />
        <Select label="Tür" name="type"><option value="category">Kategori</option><option value="collection">Koleksiyon</option></Select>
        <button className="secondary-button justify-self-start">Ekle</button>
      </form>
    </details>}
  </main>;
}
