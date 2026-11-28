import { and, count, desc, eq, inArray, like, or } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { backgroundJobs, supportRequests } from "@/db/schema";
import { getAdminViewer } from "../viewer";
import { updateSupportStatus } from "./actions";

const statuses = { new: "Yeni", in_progress: "İşleniyor", closed: "Kapalı" } as const;
const pageSize = 25;

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { user } = await getAdminViewer();
  if (user.role !== "owner") redirect("/admin");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const match = q ? or(like(supportRequests.email, `%${q}%`), like(supportRequests.subject, `%${q}%`), like(supportRequests.name, `%${q}%`)) : undefined;
  const [{ total }] = await db.select({ total: count() }).from(supportRequests).where(match);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Number.parseInt(params.page || "1", 10) || 1), pages);
  const [tickets, mailIssues] = await Promise.all([
    db.select().from(supportRequests).where(match).orderBy(desc(supportRequests.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(backgroundJobs).where(and(eq(backgroundJobs.status, "failed"),
      inArray(backgroundJobs.type, ["store_mail_support", "store_mail_inbound", "store_mail_registration"]))),
  ]);
  const link = (n: number) => `/admin/support?${new URLSearchParams({ q, page: String(n) })}`;

  return (
    <section className="p-5 md:p-10">
      <h1 className="text-3xl font-black">Destek talepleri</h1>
      <p className="mt-2 text-sm text-zinc-600">İletişim formundan gelen talepleri aç ve durumlarını güncelle.</p>
      {mailIssues[0].total > 0 && <p role="status" className="mt-3 border border-current/25 p-3 text-sm">{mailIssues[0].total} e-posta bildirimi gönderilemedi. Destek talepleri burada kayıtlı.</p>}
      <form className="my-5 flex flex-wrap gap-2" action="/admin/support">
        <input name="q" aria-label="Talep ara" defaultValue={q} maxLength={100} placeholder="Ad, e-posta veya konu" className="border border-current/25 px-3 py-2" />
        <button className="border border-current px-3 font-semibold">Ara</button>
      </form>
      {tickets.length === 0 && <p className="py-6">Talep bulunamadı.</p>}
      {tickets.map((ticket) => (
        <details key={ticket.id} className="border-t border-current/20 py-4">
          <summary className="cursor-pointer font-semibold">
            <span className="break-words">{ticket.subject}</span>
            <span className="ml-3 text-sm font-normal">· {statuses[ticket.status]} · {new Date(ticket.createdAt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</span>
          </summary>
          <p className="mt-4 break-words text-sm">{ticket.name} · <a href={`mailto:${ticket.email}`} className="underline">{ticket.email}</a></p>
          <p className="mt-3 whitespace-pre-wrap break-words rounded bg-black/5 p-3">{ticket.message}</p>
          <form action={updateSupportStatus} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="id" value={ticket.id} />
            <label className="text-sm">Durum <select name="status" defaultValue={ticket.status} className="ml-2 border border-current/25 px-2 py-1">
              {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <button className="border border-current px-3 py-1 text-sm font-semibold">Kaydet</button>
          </form>
        </details>
      ))}
      {pages > 1 && <nav aria-label="Talep sayfaları" className="mt-5 flex gap-4 text-sm">
        {page > 1 && <Link href={link(page - 1)}>← Önceki</Link>}
        <span>{page} / {pages}</span>
        {page < pages && <Link href={link(page + 1)}>Sonraki →</Link>}
      </nav>}
    </section>
  );
}
