import type { Metadata } from "next";
import { count } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db/client";
import { coupons, orders, products, users } from "@/db/schema";
import { getAdminViewer } from "./viewer";

export const metadata: Metadata = { title: "Yönetim", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const { permissions } = await getAdminViewer();
  const links = await Promise.all([
    permissions.has("products.read") ? db.select({ total: count() }).from(products).then(([row]) => ({ label: "Ürünler", href: "/admin/products", total: row.total })) : null,
    permissions.has("customers.read") ? db.select({ total: count() }).from(users).then(([row]) => ({ label: "Kullanıcılar", href: "/admin/users", total: row.total })) : null,
    permissions.has("marketing.update") ? db.select({ total: count() }).from(coupons).then(([row]) => ({ label: "Kampanyalar ve kuponlar", href: "/admin/promotions", total: row.total })) : null,
    permissions.has("orders.read") ? db.select({ total: count() }).from(orders).then(([row]) => ({ label: "Siparişler", href: null, total: row.total })) : null,
  ]);
  return <main className="site-container py-8">
    <h1 className="mb-6 text-3xl font-black">Genel bakış</h1>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {links.map((entry) => entry && <div key={entry.label} className="border border-black/15 p-5">
        <p className="text-2xl font-black">{entry.total}</p>
        {entry.href ? <Link href={entry.href} className="underline">{entry.label}</Link> : <p>{entry.label}</p>}
      </div>)}
    </div>
  </main>;
}
