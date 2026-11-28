import { z } from "zod";
import { parseTurkishPrice } from "./catalog-input";

export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
export const optionalId = z.union([id, z.literal("")]).transform((value) => value || null);
export const slug = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(130);
export const price = z.string().max(24).transform((value) => value.trim() ? parseTurkishPrice(value) : null)
  .refine((value) => value === null || value <= 100_000_000);
const stock = z.string().regex(/^\d{1,7}$/).transform(Number);
const dimension = z.string().trim().max(60);

export const productInput = z.object({
  id: optionalId, name: z.string().trim().min(2).max(160), slug, sku: z.string().trim().min(1).max(80),
  shortDescription: z.string().trim().max(500), description: z.string().trim().max(20000),
  priceAmount: price, compareAtAmount: price, status: z.enum(["draft", "published", "archived"]),
  categoryId: optionalId, collectionId: optionalId, mainMediaId: optionalId,
  trackInventory: z.boolean(), allowPreorder: z.boolean(),
});

export const variantInput = z.object({
  id: optionalId, productId: id, sku: z.string().trim().min(1).max(80),
  model: dimension, size: dimension, color: dimension,
  priceAmount: price, compareAtAmount: price, stockQuantity: stock, lowStockThreshold: stock,
  expectedStock: stock,
  imageMediaId: optionalId, status: z.enum(["active", "disabled", "out_of_stock"]),
});

export const variantLabel = (model: string, size: string, color: string) =>
  [model, size, color].filter(Boolean).join(" / ") || "Standart";
