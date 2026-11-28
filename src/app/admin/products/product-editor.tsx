import { and, asc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import { attributeValues, categories, collections, mediaAssets, productAttributes, productMedia, products, productVariants, variantAttributeValues } from "@/db/schema";
import { Field, moneyInput, Select } from "../fields";
import { getAdminViewer } from "../viewer";
import { attachGalleryImage, saveProduct, saveVariant, updateGalleryItem } from "./actions";

import type { LibraryAsset } from "@/modules/catalog/media";
import { MediaPreview } from "../media/media-library";
import { MediaPicker } from "../media/media-picker";

function VariantForm({ productId, variant, values, images }: {
  productId: string; variant?: typeof productVariants.$inferSelect; values?: Record<string, string>; images: LibraryAsset[];
}) {
  return <form action={saveVariant} className="grid gap-3 border border-black/15 p-4 sm:grid-cols-2 lg:grid-cols-3">
    <input type="hidden" name="id" value={variant?.id ?? ""} />
    <input type="hidden" name="productId" value={productId} />
    <input type="hidden" name="expectedStock" value={variant?.stockQuantity ?? 0} />
    <Field label="Model" name="model" defaultValue={values?.model ?? ""} maxLength={60} />
    <Field label="Beden" name="size" defaultValue={values?.beden ?? (variant && !Object.keys(values ?? {}).length ? variant.name : "")} maxLength={60} />
    <Field label="Renk" name="color" defaultValue={values?.renk ?? ""} maxLength={60} />
    <Field label="Varyasyon SKU" name="sku" defaultValue={variant?.sku ?? ""} required maxLength={80} />
    <Field label="Fiyat (TL, boşsa temel fiyat)" name="priceAmount" defaultValue={moneyInput(variant?.priceAmount ?? null)} />
    <Field label="Üstü çizili fiyat (TL)" name="compareAtAmount" defaultValue={moneyInput(variant?.compareAtAmount ?? null)} />
    <Field label="Stok" name="stockQuantity" type="number" min="0" defaultValue={variant?.stockQuantity ?? 0} required />
    <Field label="Düşük stok eşiği" name="lowStockThreshold" type="number" min="0" defaultValue={variant?.lowStockThreshold ?? 5} required />
    <Select label="Varyasyon durumu" name="status" defaultValue={variant?.status ?? "active"}>
      <option value="active">Aktif</option><option value="out_of_stock">Tükendi</option><option value="disabled">Pasif</option>
    </Select>
    <MediaPicker imagesOnly name="imageMediaId" label="Varyasyon görseli" value={variant?.imageMediaId} assets={images} />
    <button className="secondary-button self-end justify-self-start">{variant ? "Varyasyonu kaydet" : "Varyasyon ekle"}</button>
  </form>;
}

export async function ProductEditor({ id }: { id?: string }) {
  const { permissions } = await getAdminViewer(id ? "products.read" : "products.update");
  const editable = permissions.has("products.update");
  const [product] = id ? await db.select().from(products).where(eq(products.id, id)).limit(1) : [];
  if (id && !product) notFound();
  const [categoryRows, collectionRows, assets, variants, gallery] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)), db.select().from(collections).orderBy(asc(collections.name)),
    db.select().from(mediaAssets).orderBy(asc(mediaAssets.title)),
    id ? db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.sortOrder), asc(productVariants.name)) : [],
    id ? db.select({ asset: mediaAssets, link: productMedia }).from(productMedia)
      .innerJoin(mediaAssets, eq(productMedia.mediaId, mediaAssets.id)).where(eq(productMedia.productId, id)).orderBy(asc(productMedia.sortOrder), asc(productMedia.id)) : [],
  ]);
  const choices = variants.length ? await db.select({ id: variantAttributeValues.variantId, key: productAttributes.slug, value: attributeValues.value })
    .from(variantAttributeValues).innerJoin(attributeValues, eq(variantAttributeValues.attributeValueId, attributeValues.id))
    .innerJoin(productAttributes, eq(attributeValues.attributeId, productAttributes.id))
    .where(and(inArray(variantAttributeValues.variantId, variants.map((variant) => variant.id)))) : [];
  const valuesById = new Map<string, Record<string, string>>();
  for (const choice of choices) valuesById.set(choice.id, { ...valuesById.get(choice.id), [choice.key]: choice.value });
  const images = assets.filter((asset) => asset.type === "image");
  return <main className="site-container py-8">
    <Link className="underline" href="/admin/products">Ürünler</Link>
    <h1 className="my-5 text-3xl font-black">{product?.name ?? "Yeni ürün"}</h1>
    {editable ? <form action={saveProduct} className="grid gap-4 border border-black/15 p-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={id ?? ""} />
      <Field label="Ürün adı" name="name" defaultValue={product?.name ?? ""} required />
      <Field label="Ürün SKU" name="sku" defaultValue={product?.sku ?? ""} required />
      <Field label="Adres kısa adı" name="slug" defaultValue={product?.slug ?? ""} readOnly={Boolean(id)} required placeholder="urun-adi" />
      <Select label="Yayın durumu" name="status" defaultValue={product?.status ?? "draft"}>
        <option value="draft">Taslak</option>{id && <><option value="published">Yayında</option><option value="archived">Arşiv</option></>}
      </Select>
      <Field label="Temel fiyat (TL)" name="priceAmount" defaultValue={moneyInput(product?.priceAmount ?? null)} />
      <Field label="Üstü çizili fiyat (TL)" name="compareAtAmount" defaultValue={moneyInput(product?.compareAtAmount ?? null)} />
      <label><input name="trackInventory" type="checkbox" defaultChecked={product?.trackInventory ?? true} /> Stok takibi</label>
      <label><input name="allowPreorder" type="checkbox" defaultChecked={product?.allowPreorder} /> Ön siparişe izin ver</label>
      <Select label="Kategori" name="categoryId" defaultValue={product?.categoryId ?? ""}><option value="">Yok</option>{categoryRows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</Select>
      <Select label="Koleksiyon" name="collectionId" defaultValue={product?.collectionId ?? ""}><option value="">Yok</option>{collectionRows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</Select>
      <MediaPicker imagesOnly name="mainMediaId" label="Ana görsel" value={product?.mainMediaId} assets={images} />
      <Field label="Kısa açıklama" name="shortDescription" maxLength={500} defaultValue={product?.shortDescription ?? ""} />
      <label className="sm:col-span-2">Açıklama<textarea name="description" className="admin-input min-h-28" maxLength={20000} defaultValue={product?.description ?? ""} /></label>
      <button className="primary-button justify-self-start">{id ? "Ürünü kaydet" : "Taslak oluştur"}</button>
    </form> : <p>{product?.sku} · {product?.status}</p>}
    {product && <section className="mt-8 grid gap-4">
      <h2 className="text-2xl font-black">Varyasyonlar ve stok</h2>
      {variants.map((variant) => editable ? <details key={variant.id} className="border border-black/15 p-4">
        <summary className="cursor-pointer font-semibold">{variant.name} · {variant.sku} · {variant.stockQuantity} stok</summary>
        <div className="mt-4"><VariantForm productId={product.id} variant={variant} values={valuesById.get(variant.id)} images={images} /></div>
      </details> : <p key={variant.id}>{variant.name} · {variant.stockQuantity} stok</p>)}
      {editable && <><h3 className="font-bold">Yeni varyasyon</h3><VariantForm productId={product.id} images={images} /></>}
      <h2 className="text-2xl font-black">Ürün galerisi</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(165px,1fr))] gap-3">
        {gallery.map(({ asset, link }) => <li key={link.id} className="min-w-0 rounded border border-black/15 p-2">
          <MediaPreview asset={asset} />
          <p className="my-2 break-words text-sm font-semibold">{asset.title || asset.originalName}</p>
          {editable && <form action={updateGalleryItem} className="grid gap-2">
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="linkId" value={link.id} />
            <Field label="Sıra" name="sortOrder" type="number" min="0" max="1000000" defaultValue={link.sortOrder} required />
            <div className="flex flex-wrap gap-2">
              <button name="operation" value="reorder" className="secondary-button">Kaydet</button>
              <button name="operation" value="remove" formNoValidate className="secondary-button">Galeriden çıkar</button>
            </div>
          </form>}
        </li>)}
      </ul>
      {editable && <form action={attachGalleryImage} className="flex flex-wrap items-end gap-4">
        <input type="hidden" name="productId" value={product.id} />
        <MediaPicker name="mediaId" label="Galeri medyası" assets={assets.filter((asset) => asset.type !== "document" && !gallery.some((item) => item.asset.id === asset.id))} />
        <button className="secondary-button">Galeriye ekle</button>
      </form>}
    </section>}
  </main>;
}
