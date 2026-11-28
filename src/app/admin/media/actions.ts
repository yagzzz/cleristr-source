"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { mediaAssets } from "@/db/schema";
import { getAdminViewer } from "../viewer";
import { recordChange } from "../mutations";

export async function saveMediaDetails(form: FormData) {
  const { user } = await getAdminViewer("products.update");
  const input = z.object({
    id: z.string().min(1).max(100),
    title: z.string().trim().max(200),
    altText: z.string().trim().max(240),
  }).parse(Object.fromEntries(form));
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [asset] = await tx.update(mediaAssets).set({
      title: input.title || null, altText: input.altText || null, updatedAt: now,
    }).where(eq(mediaAssets.id, input.id)).returning({ name: mediaAssets.originalName });
    if (!asset) throw new Error("Medya bulunamadı.");
    await recordChange(tx, { actorId: user.id, action: "media.updated", entityType: "media",
      entityId: input.id, summary: input.title || asset.name, now });
  });
  revalidatePath("/admin/media");
  revalidatePath("/admin/products", "layout");
  revalidatePath("/urun/[slug]", "page");
  revalidatePath("/magaza");
  revalidatePath("/");
}
