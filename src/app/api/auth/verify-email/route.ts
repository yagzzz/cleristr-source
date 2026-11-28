import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { accountTokens, users } from "@/db/schema";
import { hashSessionToken } from "@/modules/auth/crypto";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const destination = new URL("/hesabim/giris", process.env.APP_URL || request.url);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    destination.searchParams.set("verified", "invalid");
    return NextResponse.redirect(destination);
  }

  const now = new Date().toISOString();
  const verified = await db.transaction(async (tx) => {
    const [record] = await tx.update(accountTokens).set({ consumedAt: now }).where(and(
        eq(accountTokens.type, "email_verification"),
        eq(accountTokens.tokenHash, hashSessionToken(token)),
        isNull(accountTokens.consumedAt),
        gt(accountTokens.expiresAt, now),
    )).returning({ userId: accountTokens.userId });
    if (!record) return false;
    await tx.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(and(
      eq(users.id, record.userId), eq(users.status, "active"), isNull(users.emailVerifiedAt),
    ));
    await tx.update(accountTokens).set({ consumedAt: now }).where(and(
      eq(accountTokens.type, "email_verification"), eq(accountTokens.userId, record.userId), isNull(accountTokens.consumedAt),
    ));
    return true;
  });
  destination.searchParams.set("verified", verified ? "1" : "invalid");
  return NextResponse.redirect(destination);
}
