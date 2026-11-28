import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { eq, gt, and } from "drizzle-orm";
import { verify } from "otplib";
import { db } from "@/db/client";
import { adminMfaSessions } from "@/db/schema";

const verificationLifetime = 12 * 60 * 60 * 1000;
export const setupCookie = "cleris_admin_totp_setup";

function encryptionKey() {
  const key = process.env.ADMIN_TOTP_KEY;
  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) throw new Error("ADMIN_TOTP_KEY must contain 32 hexadecimal bytes.");
  return Buffer.from(key, "hex");
}

export function sealSecret(value: string, scope: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(scope));
  return [iv, Buffer.concat([cipher.update(value, "utf8"), cipher.final()]), cipher.getAuthTag()]
    .map((part) => part.toString("base64url")).join(".");
}

export function openSecret(sealed: string, scope: string) {
  const [iv, ciphertext, tag] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !ciphertext || !tag || iv.length !== 12 || tag.length !== 16) throw new Error("Invalid TOTP secret.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAAD(Buffer.from(scope));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function readPendingSetup(cookie: string | undefined, sessionId: string) {
  if (!cookie) return null;
  try {
    const [expiry, secret] = openSecret(cookie, `setup:${sessionId}`).split(":");
    return Number(expiry) > Date.now() && secret ? secret : null;
  } catch {
    return null;
  }
}

export async function verifyAdminCode(secret: string, token: string) {
  const result = await verify({ secret, token, epochTolerance: 30 });
  return result.valid && "epoch" in result ? result.epoch : null;
}

export async function needsAdminMfa(user: { totpEnabled: boolean; sessionId: string }) {
  if (!user.totpEnabled) return process.env.ADMIN_REQUIRE_TOTP === "true";
  const since = new Date(Date.now() - verificationLifetime).toISOString();
  const [verified] = await db.select({ id: adminMfaSessions.sessionId }).from(adminMfaSessions)
    .where(and(eq(adminMfaSessions.sessionId, user.sessionId), gt(adminMfaSessions.verifiedAt, since))).limit(1);
  return !verified;
}
