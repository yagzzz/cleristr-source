"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { generateSecret } from "otplib";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { accountTokens, adminAuditLogs, adminMfaSessions, adminTotpState, users } from "@/db/schema";
import { openSecret, readPendingSetup, sealSecret, setupCookie, verifyAdminCode } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import { hashSessionToken, verifyPassword } from "@/modules/auth/crypto";
import { enforceRateLimit } from "@/modules/auth/rate-limit";
import { requireUser } from "@/modules/auth/session";

const securityPath = "/hesabim/admin-guvenlik";
const codeSchema = z.string().regex(/^\d{6}$/);
const recoveryCookie = "cleris_admin_recovery";

async function adminSession() {
  const user = await requireUser();
  if (!(await getAdminPermissions(user)).has("admin.access")) throw new Error("FORBIDDEN");
  return user;
}

export async function beginSetup(formData: FormData) {
  const user = await adminSession();
  if (user.totpEnabled) redirect(securityPath);
  const password = z.string().min(1).max(256).parse(formData.get("password"));
  await enforceRateLimit({ action: "admin.totp.setup", key: user.id, limit: 5, windowSeconds: 900 });
  const [record] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!record || !(await verifyPassword(password, record.passwordHash))) redirect(`${securityPath}?error=password`);
  const pending = sealSecret(`${Date.now() + 600_000}:${generateSecret()}`, `setup:${user.sessionId}`);
  (await cookies()).set(setupCookie, pending, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge: 600, path: securityPath,
  });
  redirect(securityPath);
}

export async function confirmCode(formData: FormData) {
  const user = await adminSession();
  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) redirect(`${securityPath}?error=code`);
  await enforceRateLimit({ action: "admin.totp.verify", key: user.id, limit: 8, windowSeconds: 300 });
  const jar = await cookies();
  const [record] = await db.select({ secret: users.totpSecretEncrypted }).from(users).where(eq(users.id, user.id)).limit(1);
  const secret = user.totpEnabled
    ? record?.secret && openSecret(record.secret, `user:${user.id}`)
    : readPendingSetup(jar.get(setupCookie)?.value, user.sessionId);
  const epoch = secret ? await verifyAdminCode(secret, parsed.data) : null;
  if (!secret || epoch === null) redirect(`${securityPath}?error=code`);

  const now = new Date().toISOString();
  const recoveryCodes = user.totpEnabled ? [] : Array.from({ length: 8 }, () => randomBytes(12).toString("hex"));
  const accepted = await db.transaction(async (tx) => {
    const [claimed] = await tx.insert(adminTotpState).values({ userId: user.id, lastEpoch: epoch })
      .onConflictDoUpdate({
        target: adminTotpState.userId, set: { lastEpoch: epoch },
        setWhere: lt(adminTotpState.lastEpoch, epoch),
      }).returning({ userId: adminTotpState.userId });
    if (!claimed) return false;

    if (!user.totpEnabled) {
      const [updated] = await tx.update(users).set({
        totpEnabled: true, totpSecretEncrypted: sealSecret(secret, `user:${user.id}`), updatedAt: now,
      }).where(and(eq(users.id, user.id), eq(users.totpEnabled, false))).returning({ id: users.id });
      if (!updated) throw new Error("TOTP setup was completed in another session.");
      await tx.insert(accountTokens).values(recoveryCodes.map((code) => ({
        id: randomUUID(), userId: user.id, type: "two_factor_recovery" as const, tokenHash: hashSessionToken(code),
        expiresAt: new Date(Date.now() + 365 * 86400_000).toISOString(), createdAt: now,
      })));
      await tx.insert(adminAuditLogs).values({
        id: randomUUID(), actorUserId: user.id, action: "admin.totp.enabled", entityType: "user",
        entityId: user.id, summary: "Yönetici iki adımlı doğrulamayı etkinleştirdi", createdAt: now,
      });
    }
    await tx.insert(adminMfaSessions).values({ sessionId: user.sessionId, verifiedAt: now })
      .onConflictDoUpdate({ target: adminMfaSessions.sessionId, set: { verifiedAt: now } });
    return true;
  });
  if (!accepted) redirect(`${securityPath}?error=code`);
  jar.set(setupCookie, "", { maxAge: 0, path: securityPath });
  if (recoveryCodes.length) {
    jar.set(recoveryCookie, sealSecret(recoveryCodes.join(","), `recovery:${user.sessionId}`), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: securityPath, maxAge: 300,
    });
    redirect(`${securityPath}?recovery=1`);
  }
  redirect("/admin");
}

export async function dismissRecoveryCodes() {
  await adminSession();
  (await cookies()).set(recoveryCookie, "", { maxAge: 0, path: securityPath });
  redirect("/admin");
}

export async function redeemRecoveryCode(formData: FormData) {
  const user = await adminSession();
  if (!user.totpEnabled) throw new Error("FORBIDDEN");
  const code = z.string().trim().toLowerCase().regex(/^[a-f0-9]{24}$/).safeParse(formData.get("recoveryCode"));
  if (!code.success) redirect(`${securityPath}?error=recovery`);
  await enforceRateLimit({ action: "admin.totp.verify", key: user.id, limit: 8, windowSeconds: 300 });
  const now = new Date().toISOString();
  const accepted = await db.transaction(async (tx) => {
    const [token] = await tx.update(accountTokens).set({ consumedAt: now }).where(and(
      eq(accountTokens.userId, user.id), eq(accountTokens.type, "two_factor_recovery"),
      eq(accountTokens.tokenHash, hashSessionToken(code.data)), isNull(accountTokens.consumedAt), gt(accountTokens.expiresAt, now),
    )).returning({ id: accountTokens.id });
    if (!token) return false;
    await tx.insert(adminMfaSessions).values({ sessionId: user.sessionId, verifiedAt: now })
      .onConflictDoUpdate({ target: adminMfaSessions.sessionId, set: { verifiedAt: now } });
    await tx.insert(adminAuditLogs).values({
      id: randomUUID(), actorUserId: user.id, action: "admin.recovery.used", entityType: "user",
      entityId: user.id, summary: "Yönetici kurtarma kodu kullanıldı", createdAt: now,
    });
    return true;
  });
  if (!accepted) redirect(`${securityPath}?error=recovery`);
  redirect("/admin");
}
