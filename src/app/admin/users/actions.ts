"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { requirePermission } from "@/modules/auth/session";
import { recordChange } from "../mutations";

export async function updateAccount(formData: FormData) {
  const actor = await requirePermission("customers.read");
  if (actor.role !== "owner") throw new Error("FORBIDDEN");
  const input = z.object({
    id: z.string().min(1).max(100), firstName: z.string().trim().max(80),
    lastName: z.string().trim().max(80), status: z.enum(["active", "suspended"]),
  }).parse(Object.fromEntries(formData));
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [account] = await tx.select({ id: users.id, role: users.role, status: users.status,
      firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, input.id)).limit(1);
    if (!account || account.role === "owner" || !["active", "suspended"].includes(account.status)) throw new Error("Bu hesap düzenlenemez.");
    await tx.update(users).set({ firstName: input.firstName || null, lastName: input.lastName || null,
      status: input.status, updatedAt: now }).where(eq(users.id, input.id));
    if (input.status === "suspended") await tx.delete(sessions).where(eq(sessions.userId, input.id));
    await recordChange(tx, { actorId: actor.id, action: "admin.user.updated", entityType: "user", entityId: input.id,
      summary: "Kullanıcı hesabı güncellendi", now, before: { status: account.status }, after: { status: input.status } });
  });
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${input.id}`);
}
