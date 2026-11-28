import { asc, desc } from "drizzle-orm";
import { db } from "@/db/client";
import { categories, couponCategories, couponProducts, coupons, products } from "@/db/schema";
import { Field, moneyInput, Select } from "../fields";
import { getAdminViewer } from "../viewer";
import { savePromotion } from "./actions";

type Option = { id: string; name: string };

function PromotionForm({ campaign, productRows, categoryRows, productId, categoryId }: {
  campaign?: typeof coupons.$inferSelect; productRows: Option[]; categoryRows: Option[]; productId?: string; categoryId?: string;
}) {
  return <form action={savePromotion} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <input type="hidden" name="id" value={campaign?.id ?? ""} />
    <Field label="Kampanya adı" name="name" required defaultValue={campaign?.name} />
    <Field label="Kupon kodu (otomatikse boş)" name="code" defaultValue={campaign?.automatic ? "" : campaign?.code} />
    <Select label="İndirim türü" name="kind" defaultValue={campaign?.kind}>
      <option value="percentage">Yüzde</option><option value="fixed">Sabit tutar</option><option value="free_shipping">Ücretsiz kargo</option>
    </Select>
    <Field label="Değer (yüzde veya TL)" name="value" defaultValue={moneyInput(campaign?.value ?? null)} />
    <Select label="Kapsam" name="scope" defaultValue={campaign?.scope}>
      <option value="cart">Tüm sepet</option><option value="product">Ürün</option><option value="category">Kategori</option>
    </Select>
    <Select label="Hedef ürün" name="productId" defaultValue={productId ?? ""}><option value="">Seçilmedi</option>
      {productRows.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
    <Select label="Hedef kategori" name="categoryId" defaultValue={categoryId ?? ""}><option value="">Seçilmedi</option>
      {categoryRows.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
    <Field label="Minimum sepet (TL)" name="minimumCartAmount" defaultValue={moneyInput(campaign?.minimumCartAmount ?? null)} />
    <Field label="İndirim tavanı (TL)" name="maximumDiscountAmount" defaultValue={moneyInput(campaign?.maximumDiscountAmount ?? null)} />
    <Field label="Toplam kullanım limiti" name="usageLimit" type="number" min="1" defaultValue={campaign?.usageLimit ?? ""} />
    <Field label="Müşteri başına limit" name="usagePerCustomer" type="number" min="1" defaultValue={campaign?.usagePerCustomer ?? ""} />
    <Field label="Başlangıç (UTC)" name="startsAt" type="datetime-local" defaultValue={campaign?.startsAt?.slice(0, 16) ?? ""} />
    <Field label="Bitiş (UTC)" name="endsAt" type="datetime-local" defaultValue={campaign?.endsAt?.slice(0, 16) ?? ""} />
    <label><input name="automatic" type="checkbox" defaultChecked={campaign?.automatic} /> Otomatik uygula</label>
    <label><input name="firstOrderOnly" type="checkbox" defaultChecked={campaign?.firstOrderOnly} /> Yalnızca ilk sipariş</label>
    <label><input name="isActive" type="checkbox" defaultChecked={campaign?.isActive ?? false} /> Etkin</label>
    <button className="primary-button justify-self-start">{campaign ? "Kampanyayı kaydet" : "Kampanya ekle"}</button>
  </form>;
}

export default async function PromotionsPage() {
  await getAdminViewer("marketing.update");
  const [campaigns, productRows, categoryRows, productTargets, categoryTargets] = await Promise.all([
    db.select().from(coupons).orderBy(desc(coupons.createdAt)),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name)),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.name)),
    db.select().from(couponProducts), db.select().from(couponCategories),
  ]);
  return <main className="site-container grid gap-5 py-8">
    <h1 className="text-3xl font-black">Kampanyalar ve kuponlar</h1>
    <p>Bir siparişte bir kampanya uygulanır. Kod girilmezse geçerli otomatik kampanyalar arasından en düşük toplam seçilir.</p>
    <details className="border border-black/15 p-5" open><summary className="cursor-pointer font-bold">Yeni kampanya</summary>
      <PromotionForm productRows={productRows} categoryRows={categoryRows} /></details>
    {campaigns.map((campaign) => <details className="border border-black/15 p-5" key={campaign.id}>
      <summary className="cursor-pointer font-bold">{campaign.name} · {campaign.automatic ? "Otomatik" : campaign.code} · {campaign.isActive ? "Etkin" : "Pasif"}</summary>
      {campaign.scope === "customer" ? <p className="mt-3 text-sm text-muted">Müşteriye bağlı kupon. Süresi ve durumu otomasyon tarafından yönetilir.</p> :
      <PromotionForm campaign={campaign} productRows={productRows} categoryRows={categoryRows}
        productId={productTargets.find((target) => target.couponId === campaign.id)?.productId}
        categoryId={categoryTargets.find((target) => target.couponId === campaign.id)?.categoryId} />}
    </details>)}
  </main>;
}
