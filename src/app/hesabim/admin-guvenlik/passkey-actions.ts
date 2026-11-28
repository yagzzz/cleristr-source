"use server";

import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { db } from "@/db/client";
import { adminAuditLogs, adminMfaSessions, adminPasskeys, adminPasskeyChallenges } from "@/db/schema";
import { needsAdminMfa } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import { enforceRateLimit } from "@/modules/auth/rate-limit";
import { requireUser } from "@/modules/auth/session";

function relyingParty() {
  const url = new URL(process.env.APP_URL ?? "http://localhost:3000");
  return { rpID: url.hostname, origin: url.origin };
}

async function authorize(register: boolean) {
  const user = await requireUser();
  if (!user.totpEnabled || !(await getAdminPermissions(user)).has("admin.access")) throw new Error("FORBIDDEN");
  if (register && await needsAdminMfa(user)) throw new Error("MFA_REQUIRED");
  await enforceRateLimit({ action: "admin.passkey", key: user.id, limit: 16, windowSeconds: 300 });
  return user;
}

async function saveChallenge(sessionId: string, challenge: string, purpose: "register" | "authenticate") {
  const value = { challenge, purpose, expiresAt: new Date(Date.now() + 300_000).toISOString() };
  await db.insert(adminPasskeyChallenges).values({ sessionId, ...value })
    .onConflictDoUpdate({ target: adminPasskeyChallenges.sessionId, set: value });
}

async function consumeChallenge(sessionId: string, purpose: "register" | "authenticate") {
  const [record] = await db.delete(adminPasskeyChallenges).where(and(
    eq(adminPasskeyChallenges.sessionId, sessionId), eq(adminPasskeyChallenges.purpose, purpose),
    gt(adminPasskeyChallenges.expiresAt, new Date().toISOString()),
  )).returning({ challenge: adminPasskeyChallenges.challenge });
  if (!record) throw new Error("PASSKEY_CHALLENGE_EXPIRED");
  return record.challenge;
}

export async function beginPasskeyRegistration() {
  const user = await authorize(true);
  const { rpID } = relyingParty();
  const existing = await db.select({ id: adminPasskeys.id }).from(adminPasskeys).where(eq(adminPasskeys.userId, user.id));
  if (existing.length >= 10) throw new Error("PASSKEY_LIMIT");
  const options = await generateRegistrationOptions({
    rpName: "Cleris", rpID, userID: new TextEncoder().encode(user.id), userName: user.email,
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    excludeCredentials: existing,
  });
  await saveChallenge(user.sessionId, options.challenge, "register");
  return options;
}

export async function finishPasskeyRegistration(response: RegistrationResponseJSON) {
  const user = await authorize(true);
  const { rpID, origin } = relyingParty();
  const result = await verifyRegistrationResponse({
    response, expectedChallenge: await consumeChallenge(user.sessionId, "register"),
    expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
  });
  if (!result.verified || !result.registrationInfo) throw new Error("PASSKEY_REGISTRATION_FAILED");
  const credential = result.registrationInfo.credential;
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.insert(adminPasskeys).values({ id: credential.id, userId: user.id,
      publicKey: Buffer.from(credential.publicKey).toString("base64url"), counter: credential.counter, createdAt: now });
    await tx.insert(adminAuditLogs).values({ id: randomUUID(), actorUserId: user.id, action: "admin.passkey.created",
      entityType: "user", entityId: user.id, summary: "Yönetici geçiş anahtarı ekledi", createdAt: now });
  });
}

export async function beginPasskeyAuthentication() {
  const user = await authorize(false);
  const { rpID } = relyingParty();
  const existing = await db.select({ id: adminPasskeys.id }).from(adminPasskeys).where(eq(adminPasskeys.userId, user.id));
  if (!existing.length) throw new Error("PASSKEY_NOT_FOUND");
  const options = await generateAuthenticationOptions({ rpID, allowCredentials: existing, userVerification: "required" });
  await saveChallenge(user.sessionId, options.challenge, "authenticate");
  return options;
}

export async function finishPasskeyAuthentication(response: AuthenticationResponseJSON) {
  const user = await authorize(false);
  const { rpID, origin } = relyingParty();
  const filter = and(eq(adminPasskeys.userId, user.id), eq(adminPasskeys.id, response.id));
  const [credential] = await db.select().from(adminPasskeys).where(filter).limit(1);
  if (!credential) throw new Error("PASSKEY_NOT_FOUND");
  const result = await verifyAuthenticationResponse({
    response, expectedChallenge: await consumeChallenge(user.sessionId, "authenticate"),
    expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: credential.id, publicKey: new Uint8Array(Buffer.from(credential.publicKey, "base64url")), counter: credential.counter },
  });
  if (!result.verified) throw new Error("PASSKEY_AUTHENTICATION_FAILED");
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [updated] = await tx.update(adminPasskeys).set({ counter: result.authenticationInfo.newCounter })
      .where(and(filter, eq(adminPasskeys.counter, credential.counter))).returning({ id: adminPasskeys.id });
    if (!updated) throw new Error("PASSKEY_CHANGED");
    await tx.insert(adminMfaSessions).values({ sessionId: user.sessionId, verifiedAt: now })
      .onConflictDoUpdate({ target: adminMfaSessions.sessionId, set: { verifiedAt: now } });
  });
}
