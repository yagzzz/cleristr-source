"use server";

import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { accountTokens, adminAuditLogs, users } from "@/db/schema";
import { hashPassword, hashSessionToken } from "@/modules/auth/crypto";
import { parsePasswordResetSubmission } from "@/modules/auth/password-reset";
import { enforceRateLimit } from "@/modules/auth/rate-limit";
import { createSession, deleteCurrentSession } from "@/modules/auth/session";

export async function acceptInvite(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  let input: { token: string; password: string };
  try {
    input = parsePasswordResetSubmission({
      token: formData.get("token"), password: formData.get("password"), confirmPassword: formData.get("confirmPassword"),
    });
  } catch {
    return { error: "Davet bağlantısını ve eşleşen güçlü parolayı kontrol et." };
  }
  const tokenHash = hashSessionToken(input.token);
  await enforceRateLimit({ action: "admin.invite.accept", key: tokenHash, limit: 5, windowSeconds: 900 });
  const now = new Date().toISOString();
  const filter = and(eq(accountTokens.tokenHash, tokenHash), eq(accountTokens.type, "admin_invite"),
    isNull(accountTokens.consumedAt), gt(accountTokens.expiresAt, now));
  const [candidate] = await db.select({ id: accountTokens.id }).from(accountTokens).where(filter).limit(1);
  if (!candidate) return { error: "Bu davetin süresi dolmuş veya daha önce kullanılmış." };
  const passwordHash = await hashPassword(input.password);
  const userId = await db.transaction(async (tx) => {
    const [claim] = await tx.update(accountTokens).set({ consumedAt: now }).where(filter)
      .returning({ userId: accountTokens.userId });
    if (!claim) return null;
    const [user] = await tx.update(users).set({ status: "active", passwordHash, updatedAt: now })
      .where(and(eq(users.id, claim.userId), eq(users.status, "invited"))).returning({ id: users.id });
    if (!user) return null;
    await tx.insert(adminAuditLogs).values({
      id: randomUUID(), actorUserId: user.id, action: "admin.invite.accepted", entityType: "user",
      entityId: user.id, summary: "Yönetici daveti kabul edildi", createdAt: now,
    });
    return user.id;
  });
  if (!userId) return { error: "Bu davet artık geçerli değil." };
  await deleteCurrentSession();
  await createSession(userId);
  redirect("/admin");
}
