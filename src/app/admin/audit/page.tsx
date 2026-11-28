import { needsAdminMfa } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { adminAuditLogs } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";

export const metadata: Metadata = { title: "İşlem geçmişi", robots: { index: false, follow: false } };

const pageSize = 30;
const cursorSchema = z.tuple([z.iso.datetime(), z.string().max(100)]);
const dateFormatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  dateStyle: "short",
  timeStyle: "short",
});

export default async function AuditPage({ searchParams }: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin");
  const permissions = await getAdminPermissions(user);
  if (!permissions.has("admin.access") || !permissions.has("audit.read")) redirect("/admin");
  if (await needsAdminMfa(user)) redirect("/hesabim/admin-guvenlik");

  const { before } = await searchParams;
  const cursor = typeof before === "string" ? cursorSchema.safeParse(before.split(",")) : null;
  const rows = await db.select({
    id: adminAuditLogs.id,
    createdAt: adminAuditLogs.createdAt,
    actorUserId: adminAuditLogs.actorUserId,
    action: adminAuditLogs.action,
    summary: adminAuditLogs.summary,
  }).from(adminAuditLogs)
    .where(cursor?.success
      ? or(lt(adminAuditLogs.createdAt, cursor.data[0]), and(eq(adminAuditLogs.createdAt, cursor.data[0]), lt(adminAuditLogs.id, cursor.data[1])))
      : undefined)
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(pageSize + 1);

  const entries = rows.slice(0, pageSize);
  const last = entries.at(-1);
  return (
    <main className="site-container py-8">
      <h1 className="mb-6 text-3xl font-black">İşlem geçmişi</h1>
      {entries.length ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr>{["Tarih", "İşlem", "Yönetici", "Açıklama"].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
            <tbody>{entries.map((entry) => (
              <tr key={entry.id} className="border-t border-black/15">
                <td className="whitespace-nowrap p-3"><time dateTime={entry.createdAt}>{dateFormatter.format(new Date(entry.createdAt))}</time></td>
                <td className="p-3">{entry.action}</td>
                <td className="p-3">{entry.actorUserId ?? "Sistem"}</td>
                <td className="p-3">{entry.summary}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="text-muted">Gösterilecek işlem kaydı yok.</p>}
      {rows.length > pageSize && last && (
        <Link className="secondary-button mt-6" href={{ pathname: "/admin/audit", query: { before: [last.createdAt, last.id].join(",") } }}>
          Daha eski işlemler
        </Link>
      )}
    </main>
  );
}
