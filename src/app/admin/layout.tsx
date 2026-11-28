import { needsAdminMfa } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import type { Permission } from "@/modules/auth/permissions";
import { getCurrentUser } from "@/modules/auth/session";

const navigation: { label: string; href: string; permission: Permission }[] = [
  { label: "Genel bakış", href: "/admin", permission: "admin.access" },
  { label: "Medya", href: "/admin/media", permission: "products.update" },
  { label: "Ürünler", href: "/admin/products", permission: "products.read" },
  { label: "Kullanıcılar", href: "/admin/users", permission: "customers.read" },
  { label: "Kampanyalar ve kuponlar", href: "/admin/promotions", permission: "marketing.update" },
  { label: "E-posta otomasyonları", href: "/admin/automations", permission: "marketing.update" },
  { label: "Duyuru", href: "/admin/operations#announcement", permission: "content.update" },
  { label: "Kargo", href: "/admin/operations#shipping", permission: "shipping.update" },
  { label: "İşlem geçmişi", href: "/admin/audit", permission: "audit.read" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/hesabim/giris?next=/admin");
  const permissions = await getAdminPermissions(user);
  if (!permissions.has("admin.access")) redirect("/");
  if (await needsAdminMfa(user)) redirect("/hesabim/admin-guvenlik");

  return (
    <div className="mx-auto grid max-w-screen-2xl items-start lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="border-b border-black/15 p-5 lg:sticky lg:top-0 lg:border-b-0 lg:border-r">
        <p className="mb-4 font-black">CLERIS Yönetim</p>
        <nav aria-label="Yönetim" className="flex flex-wrap gap-1 lg:flex-col">
          {navigation.filter(({ permission }) => permissions.has(permission)).map(({ href, label }) => (
            <Link key={href} href={href} className="rounded px-3 py-2 text-sm font-semibold hover:bg-black/5 focus-visible:outline">
              {label}
            </Link>
          ))}
          {user.role === "owner" && <Link href="/admin/support" className="rounded px-3 py-2 text-sm font-semibold hover:bg-black/5">Destek talepleri</Link>}
          {user.role === "owner" && <Link href="/admin/mail" className="rounded px-3 py-2 text-sm font-semibold hover:bg-black/5">E-posta</Link>}
          {user.role === "owner" && <Link href="/admin/access" className="rounded px-3 py-2 text-sm font-semibold hover:bg-black/5">Roller ve izinler</Link>}
      <Link href="/hesabim/admin-guvenlik" className="rounded px-3 py-2 text-sm font-semibold hover:bg-black/5">İki adımlı doğrulama</Link>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
