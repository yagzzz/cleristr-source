import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/db/client";
import { accountTokens } from "@/db/schema";
import { getLocale } from "@/i18n/server";
import { isEmailDeliveryConfigured, sendEmail } from "@/modules/notifications/email-provider";
import { createSessionToken, hashSessionToken } from "./crypto";

export async function sendVerification(user: { id: string; email: string }): Promise<"sent" | "unavailable"> {
  if (!isEmailDeliveryConfigured()) return "unavailable";
  const token = createSessionToken();
  const now = new Date();
  const id = randomUUID();
  const url = new URL("/api/auth/verify-email", process.env.APP_URL || "http://localhost:3000");
  url.searchParams.set("token", token);
  const english = (await getLocale()) === "en";
  await db.insert(accountTokens).values({
    id, userId: user.id, type: "email_verification", tokenHash: hashSessionToken(token),
    expiresAt: new Date(now.getTime() + 24 * 3600_000).toISOString(), createdAt: now.toISOString(),
  });
  try {
    await sendEmail({
      to: user.email, idempotencyKey: `verification/${id}`,
      subject: english ? "CLERIS email verification" : "CLERIS e-posta doğrulama",
      text: english ? `Verify your email: ${url.href}` : `E-posta adresinizi doğrulayın: ${url.href}`,
    });
    return "sent";
  } catch {
    console.warn(JSON.stringify({ event: "auth.verification_delivery_failed", tokenId: id }));
    return "unavailable";
  }
}
