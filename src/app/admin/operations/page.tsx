import { asc, desc, eq } from "drizzle-orm";
import { Megaphone, Truck } from "lucide-react";
import { redirect } from "next/navigation";
import { createShippingMethodAction, saveTopAnnouncementAction } from "../actions";
import { db } from "@/db/client";
import { announcements, shippingMethods } from "@/db/schema";
import { getAdminViewer } from "../viewer";

function money(amount: number | null) {
  return amount === null ? "Tanımlanmadı" : new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(amount / 100);
}
export default async function OperationsPage() {
  const { permissions } = await getAdminViewer();
  const canEditContent = permissions.has("content.update");
  const canEditShipping = permissions.has("shipping.update");
  if (!canEditContent && !canEditShipping) redirect("/admin");
  const [methods, topAnnouncements] = await Promise.all([
    canEditShipping ? db.select().from(shippingMethods).orderBy(asc(shippingMethods.sortOrder)) : [],
    canEditContent ? db.select().from(announcements).where(eq(announcements.type, "top_bar")).orderBy(desc(announcements.updatedAt)).limit(1) : [],
  ]);
  const topAnnouncement = topAnnouncements[0];
  return <main className="site-container py-8">
    <h1 className="mb-6 text-3xl font-black">Mağaza ayarları</h1>
      {canEditContent && <section id="announcement" className="mb-10 scroll-mt-4 border border-black/15 bg-white p-5 sm:p-7"><div className="flex items-center gap-3"><Megaphone aria-hidden="true" /><div><h2 className="text-2xl font-black">Üst duyuru</h2><p className="text-sm text-muted">Kapatılabilir CLERIS kampanya şeridi. Mesaj, bağlantı ve yayın durumu gerçek zamanlı güncellenir.</p></div></div><form action={saveTopAnnouncementAction} className="mt-6 grid gap-4 sm:grid-cols-2"><input type="hidden" name="announcementId" value={topAnnouncement?.id || ""} /><AdminField label="Duyuru metni" name="message" defaultValue={topAnnouncement?.message || ""} placeholder="Örn. Yeni drop için bildirimleri aç" /><AdminField label="Bağlantı (opsiyonel)" name="href" defaultValue={topAnnouncement?.href || ""} placeholder="/magaza veya https://..." required={false} /><label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={topAnnouncement?.isActive ?? false} /> Duyuruyu göster</label><label className="flex items-center gap-2 text-sm"><input name="dismissible" type="checkbox" defaultChecked={topAnnouncement?.dismissible ?? true} /> Kullanıcı kapatabilsin</label><div className="sm:col-span-2 flex justify-end"><button type="submit" className="primary-button">Duyuruyu kaydet</button></div></form></section>}

      {canEditShipping && <section id="shipping" className="scroll-mt-4 border border-black/15 bg-white p-5 sm:p-7"><div className="flex items-center gap-3"><Truck aria-hidden="true" /><div><h2 className="text-2xl font-black">Kargo yöntemleri</h2><p className="text-sm text-muted">Checkout yalnızca aktif bir kargo yöntemi olduğunda başlar.</p></div></div><div className="mt-6 grid gap-3">{methods.length ? methods.map((method) => <div key={method.id} className="flex flex-wrap justify-between gap-3 border border-black/15 p-4 text-sm"><div><strong>{method.name}</strong><p className="text-muted">{method.code} · {method.estimatedMinDays || "?"}-{method.estimatedMaxDays || "?"} iş günü</p></div><p className="font-semibold">{money(method.basePriceAmount)}</p></div>) : <p className="text-sm text-muted">Henüz yayımlanmış kargo yöntemi yok.</p>}</div><form action={createShippingMethodAction} className="mt-6 grid gap-4 border-t border-black/15 pt-6 sm:grid-cols-2 lg:grid-cols-4"><AdminField label="Kargo adı" name="name" placeholder="Örn. Standart teslimat" /><AdminField label="Kod" name="code" placeholder="standard" /><AdminField label="Ücret (TL)" name="basePriceAmount" placeholder="Örn. 79,90" /><AdminField label="Ücretsiz kargo eşiği (TL)" name="freeThresholdAmount" required={false} placeholder="Opsiyonel" /><AdminField label="En erken gün" name="estimatedMinDays" inputMode="numeric" defaultValue="2" /><AdminField label="En geç gün" name="estimatedMaxDays" inputMode="numeric" defaultValue="5" /><label className="sm:col-span-2 text-sm font-semibold">Açıklama<input name="description" className="admin-input" placeholder="Teslimat hakkında kısa açıklama" /></label><div className="sm:col-span-2 lg:col-span-4 flex justify-end"><button className="primary-button" type="submit">Kargo yöntemi ekle</button></div></form></section>}
    </main>;
}

function AdminField({ label, name, defaultValue, placeholder, required = true, inputMode }: { label: string; name: string; defaultValue?: string; placeholder?: string; required?: boolean; inputMode?: "numeric" | "decimal" }) {
  return <label className="text-sm font-semibold">{label}<input name={name} required={required} defaultValue={defaultValue} placeholder={placeholder} inputMode={inputMode} className="admin-input" /></label>;
}
