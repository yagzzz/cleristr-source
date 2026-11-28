"use server";

import { randomUUID } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { attributeValues, categories, collections, inventoryMovements, mediaAssets, productAttributes, productMedia, products, productVariants, variantAttributeValues } from "@/db/schema";
import { id, productInput, slug, variantInput, variantLabel } from "@/modules/admin/product-input";
import { requirePermission } from "@/modules/auth/session";
import { recordChange } from "../mutations";

function refreshProduct(productId: string, productSlug: string) {
  for (const path of ["/", "/magaza", "/admin/products", `/admin/products/${productId}`, `/urun/${productSlug}`]) revalidatePath(path);
}

export async function saveProduct(formData: FormData) {
  const actor = await requirePermission("products.update");
  const input = productInput.parse({ ...Object.fromEntries(formData),
    trackInventory: formData.get("trackInventory") === "on", allowPreorder: formData.get("allowPreorder") === "on" });
  const productId = input.id ?? randomUUID();
  const now = new Date().toISOString();
  const productSlug = await db.transaction(async (tx) => {
    const [previous] = await tx.select().from(products).where(eq(products.id, productId)).limit(1);
    if (input.id && !previous) throw new Error("Ürün bulunamadı.");
    if (previous && input.slug !== previous.slug) throw new Error("Mevcut ürünün adresi değiştirilemez.");
    if (input.status === "published" && !previous) throw new Error("Ürünü önce taslak olarak oluştur.");
    if (input.status === "published") {
      const [sellable] = await tx.select({ id: productVariants.id }).from(productVariants)
        .where(and(eq(productVariants.productId, productId), eq(productVariants.status, "active"),
          sql`coalesce(${productVariants.priceAmount}, ${input.priceAmount}) > 0`)).limit(1);
      if (!sellable) throw new Error("Yayınlamak için fiyatı olan aktif bir varyasyon ekle.");
    }
    if (input.mainMediaId) {
      const [asset] = await tx.select({ id: mediaAssets.id }).from(mediaAssets)
        .where(and(eq(mediaAssets.id, input.mainMediaId), eq(mediaAssets.type, "image"))).limit(1);
      if (!asset) throw new Error("Ana görsel bulunamadı.");
    }
    const values = {
      name: input.name, slug: input.slug, sku: input.sku, shortDescription: input.shortDescription,
      description: input.description, priceAmount: input.priceAmount, compareAtAmount: input.compareAtAmount,
      status: input.status, categoryId: input.categoryId, collectionId: input.collectionId,
      trackInventory: input.trackInventory, allowPreorder: input.allowPreorder,
      mainMediaId: input.mainMediaId, publishedAt: input.status === "published" ? previous?.publishedAt ?? now : previous?.publishedAt ?? null,
      updatedAt: now,
    };
    if (previous) await tx.update(products).set(values).where(eq(products.id, productId));
    else await tx.insert(products).values({ ...values, id: productId, createdAt: now });
    await recordChange(tx, { actorId: actor.id, action: previous ? "product.updated" : "product.created",
      entityType: "product", entityId: productId, summary: input.name, now,
      before: previous ? { status: previous.status, priceAmount: previous.priceAmount } : undefined,
      after: { status: input.status, priceAmount: input.priceAmount } });
    return input.slug;
  });
  refreshProduct(productId, productSlug);
  redirect(`/admin/products/${productId}`);
}

export async function saveVariant(formData: FormData) {
  const actor = await requirePermission("products.update");
  const input = variantInput.parse(Object.fromEntries(formData));
  const variantId = input.id ?? randomUUID();
  const now = new Date().toISOString();
  const name = variantLabel(input.model, input.size, input.color);
  const productSlug = await db.transaction(async (tx) => {
    const [product] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, input.productId)).limit(1);
    if (!product) throw new Error("Ürün bulunamadı.");
    const [previous] = await tx.select().from(productVariants)
      .where(and(eq(productVariants.id, variantId), eq(productVariants.productId, input.productId))).limit(1);
    if (input.id && !previous) throw new Error("Varyasyon bu ürüne ait değil.");
    if (previous && previous.stockQuantity !== input.expectedStock) throw new Error("Stok değişti. Sayfayı yenileyip yeniden dene.");
    const [duplicate] = await tx.select({ id: productVariants.id }).from(productVariants).where(and(
      eq(productVariants.productId, input.productId), ne(productVariants.id, variantId),
      sql`lower(${productVariants.name}) = lower(${name})`,
    )).limit(1);
    if (duplicate) throw new Error("Bu model, beden ve renk kombinasyonu zaten var.");
    if (input.imageMediaId) {
      const [asset] = await tx.select({ id: mediaAssets.id }).from(mediaAssets)
        .where(and(eq(mediaAssets.id, input.imageMediaId), eq(mediaAssets.type, "image"))).limit(1);
      if (!asset) throw new Error("Varyasyon görseli bulunamadı.");
    }
    const values = {
      name, sku: input.sku, priceAmount: input.priceAmount, compareAtAmount: input.compareAtAmount,
      stockQuantity: input.stockQuantity, lowStockThreshold: input.lowStockThreshold, status: input.status,
      imageMediaId: input.imageMediaId, updatedAt: now,
    };
    if (previous) await tx.update(productVariants).set(values).where(eq(productVariants.id, variantId));
    else await tx.insert(productVariants).values({ ...values, id: variantId, productId: input.productId, createdAt: now });
    await tx.delete(variantAttributeValues).where(eq(variantAttributeValues.variantId, variantId));
    for (const [key, label, value] of [["model", "Model", input.model], ["beden", "Beden", input.size], ["renk", "Renk", input.color]]) {
      if (!value) continue;
      await tx.insert(productAttributes).values({ id: randomUUID(), slug: key, name: label, createdAt: now, updatedAt: now })
        .onConflictDoNothing({ target: productAttributes.slug });
      const [attribute] = await tx.select({ id: productAttributes.id }).from(productAttributes).where(eq(productAttributes.slug, key));
      const valueKey = value.toLocaleLowerCase("tr-TR");
      await tx.insert(attributeValues).values({ id: randomUUID(), attributeId: attribute.id, value, slug: valueKey, createdAt: now, updatedAt: now })
        .onConflictDoNothing({ target: [attributeValues.attributeId, attributeValues.slug] });
      const [option] = await tx.select({ id: attributeValues.id }).from(attributeValues)
        .where(and(eq(attributeValues.attributeId, attribute.id), eq(attributeValues.slug, valueKey)));
      await tx.insert(variantAttributeValues).values({ id: randomUUID(), variantId, attributeValueId: option.id });
    }
    const delta = input.stockQuantity - (previous?.stockQuantity ?? 0);
    if (delta) await tx.insert(inventoryMovements).values({
      id: randomUUID(), productId: input.productId, variantId, type: "adjustment",
      quantityDelta: delta, referenceType: "admin", referenceId: actor.id, actorUserId: actor.id,
      note: "Admin stock adjustment", createdAt: now,
    });
    await tx.update(products).set({ stockQuantity: sql`(select coalesce(sum(stock_quantity), 0) from product_variants where product_id = ${input.productId})`, updatedAt: now })
      .where(eq(products.id, input.productId));
    await recordChange(tx, { actorId: actor.id, action: previous ? "variant.updated" : "variant.created",
      entityType: "variant", entityId: variantId, summary: name, now,
      before: previous ? { stockQuantity: previous.stockQuantity } : undefined,
      after: { stockQuantity: input.stockQuantity, status: input.status } });
    return product.slug;
  });
  refreshProduct(input.productId, productSlug);
}

export async function createGrouping(formData: FormData) {
  const actor = await requirePermission("products.update");
  const input = z.object({ name: z.string().trim().min(2).max(100), slug, type: z.enum(["category", "collection"]) }).parse(Object.fromEntries(formData));
  const now = new Date().toISOString();
  const groupingId = randomUUID();
  await db.transaction(async (tx) => {
    const values = { id: groupingId, name: input.name, slug: input.slug, createdAt: now, updatedAt: now };
    if (input.type === "category") await tx.insert(categories).values(values);
    else await tx.insert(collections).values(values);
    await recordChange(tx, { actorId: actor.id, action: `${input.type}.created`, entityType: input.type,
      entityId: groupingId, summary: input.name, now });
  });
  revalidatePath("/admin/products", "layout");
  revalidatePath("/magaza");
}

export async function attachGalleryImage(formData: FormData) {
  const actor = await requirePermission("products.update");
  const input = z.object({ productId: id, mediaId: id }).parse(Object.fromEntries(formData));
  const now = new Date().toISOString();
  const productSlug = await db.transaction(async (tx) => {
    const [product] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, input.productId)).limit(1);
    const [media] = await tx.select({ type: mediaAssets.type }).from(mediaAssets).where(eq(mediaAssets.id, input.mediaId)).limit(1);
    if (!product || !media || !["image", "video"].includes(media.type)) throw new Error("Ürün veya medya bulunamadı.");
    const inserted = await tx.insert(productMedia).values({ id: randomUUID(), ...input,
      sortOrder: sql`(select coalesce(max(sort_order), -1) + 1 from product_media where product_id = ${input.productId})`,
      role: media.type === "video" ? "video" : "image", createdAt: now })
      .onConflictDoNothing({ target: [productMedia.productId, productMedia.mediaId] }).returning({ id: productMedia.id });
    if (inserted.length) await recordChange(tx, { actorId: actor.id, action: "product.media_added",
      entityType: "product", entityId: input.productId, summary: "Galeri medyası eklendi", now });
    return product.slug;
  });
  refreshProduct(input.productId, productSlug);
}

export async function updateGalleryItem(formData: FormData) {
  const actor = await requirePermission("products.update");
  const input = z.object({ productId: id, linkId: id, operation: z.enum(["remove", "reorder"]) })
    .parse(Object.fromEntries(formData));
  const sortOrder = input.operation === "reorder" ? z.coerce.number().int().min(0).max(1000000).parse(formData.get("sortOrder")) : 0;
  const productSlug = await db.transaction(async (tx) => {
    const [product] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, input.productId)).limit(1);
    if (!product) throw new Error("Ürün bulunamadı.");
    const match = and(eq(productMedia.id, input.linkId), eq(productMedia.productId, input.productId));
    const changed = input.operation === "remove"
      ? await tx.delete(productMedia).where(match).returning({ id: productMedia.id })
      : await tx.update(productMedia).set({ sortOrder }).where(match).returning({ id: productMedia.id });
    if (changed.length) await recordChange(tx, {
      actorId: actor.id, action: input.operation === "remove" ? "product.media_removed" : "product.media_reordered",
      entityType: "product", entityId: input.productId, summary: input.linkId, now: new Date().toISOString(),
    });
    return product.slug;
  });
  refreshProduct(input.productId, productSlug);
}
