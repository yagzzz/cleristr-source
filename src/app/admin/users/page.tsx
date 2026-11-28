import { asc, like, or } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { getAdminViewer } from "../viewer";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await getAdminViewer("customers.read");
  const input = await searchParams;
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const page = Math.min(10000, Math.max(1, Number.parseInt(input.page ?? "1", 10) || 1));
  const rows = await db.select({ id: users.id, email: users.email, firstName: users.firstName,
    lastName: users.lastName, role: users.role, status: users.status }).from(users)
    .where(q ? or(like(users.email, `%${q}%`), like(users.firstName, `%${q}%`), like(users.lastName, `%${q}%`)) : undefined)
    .orderBy(asc(users.email), asc(users.id)).limit(31).offset((page - 1) * 30);
  return <main className="site-container py-8">
    <h1 className="mb-4 text-3xl font-black">Kullanıcılar</h1>
    <form className="mb-5 flex gap-3"><input className="admin-input" name="q" aria-label="Kullanıcı ara" defaultValue={q} placeholder="Ad veya e-posta" /><button className="secondary-button">Ara</button></form>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr>{["E-posta", "Ad soyad", "Temel rol", "Durum"].map((item) => <th className="p-3" key={item} scope="col">{item}</th>)}</tr></thead>
      <tbody>{rows.slice(0, 30).map((account) => <tr key={account.id} className="border-t border-black/15">
        <td className="p-3"><Link className="underline" href={`/admin/users/${account.id}`}>{account.email}</Link></td>
        <td className="p-3">{[account.firstName, account.lastName].filter(Boolean).join(" ") || "—"}</td>
        <td className="p-3">{account.role}</td><td className="p-3">{account.status}</td>
      </tr>)}</tbody>
    </table></div>
    {!rows.length && <p className="mt-4">Kullanıcı bulunamadı.</p>}
    <div className="mt-5 flex gap-4">{page > 1 && <Link href={{ query: { q, page: page - 1 } }}>Önceki</Link>}
      {rows.length > 30 && <Link href={{ query: { q, page: page + 1 } }}>Sonraki</Link>}</div>
  </main>;
}
