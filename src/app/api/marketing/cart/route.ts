import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { cartItems, carts, products, productVariants, users } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";

const itemsSchema = z.array(z.object({
  productId: z.string().min(1).max(100),
  variantId: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(99),
})).max(30);

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(process.env.APP_URL || request.url).origin) return new Response(null, { status: 403 });
  const user = await getCurrentUser();
  if (!user?.emailVerifiedAt || user.role !== "customer") return new Response(null, { status: 204 });
  const parsed = itemsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });

  const cartId = `automation-cart-${user.id}`;
  await db.transaction(async (tx) => {
    const [account] = await tx.select({ optedIn: users.marketingEmailOptIn }).from(users).where(eq(users.id, user.id));
    if (!account?.optedIn) return;
    const requested = new Map(parsed.data.map((item) => [item.variantId, item]));
    const catalog = requested.size ? await tx.select({ variantId: productVariants.id, productId: products.id })
      .from(productVariants).innerJoin(products, eq(products.id, productVariants.productId)).where(and(
        inArray(productVariants.id, [...requested.keys()]), eq(productVariants.status, "active"), eq(products.status, "published"),
      )) : [];
    const valid = catalog.flatMap((row) => {
      const item = requested.get(row.variantId);
      return item?.productId === row.productId ? [item] : [];
    });
    const previous = await tx.select({ variantId: cartItems.variantId, quantity: cartItems.quantity }).from(cartItems).where(eq(cartItems.cartId, cartId));
    if (previous.length === valid.length && valid.every((item) =>
      previous.some((old) => old.variantId === item.variantId && old.quantity === item.quantity))) return;
    const now = new Date().toISOString();
    await tx.insert(carts).values({ id: cartId, userId: user.id, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: carts.id, set: { updatedAt: now } });
    await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
    if (valid.length) await tx.insert(cartItems).values(valid.map((item) => ({
      ...item, id: `${cartId}-${item.variantId}`, cartId, addedAt: now, updatedAt: now,
    })));
  });
  return new Response(null, { status: 204 });
}
