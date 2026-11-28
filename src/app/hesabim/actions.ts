"use server";

import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { accountTokens, sessions, users } from "@/db/schema";
import { createSessionToken, hashPassword, hashSessionToken, verifyPassword } from "@/modules/auth/crypto";
import { parsePasswordResetSubmission, passwordPolicy } from "@/modules/auth/password-reset";
import { enforceRateLimit, RateLimitError } from "@/modules/auth/rate-limit";
import { createSession, deleteCurrentSession } from "@/modules/auth/session";
import { isEmailDeliveryConfigured, sendEmail } from "@/modules/notifications/email-provider";
import { enqueueNotification, infoRecipients } from "@/modules/notifications/store-notifications";
import { sendVerification } from "@/modules/auth/email-verification";
import { getLocale } from "@/i18n/server";
import { localizeFormState } from "@/i18n/server-messages";

export type AuthFormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

const emailSchema = z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi girin.").max(100);
const passwordSchema = passwordPolicy;

const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Ad en az 2 karakter olmalı.").max(60),
  lastName: z.string().trim().min(2, "Soyad en az 2 karakter olmalı.").max(60),
  email: emailSchema,
  password: passwordSchema,
  // İsteğe bağlı Türk cep telefonu: boşluklar atılır, 5 ile başlayan 10 hane olarak doğrulanır ve +90 önekiyle saklanır.
  phone: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => value === "" || /^5\d{9}$/.test(value), "Telefon numarası 5 ile başlayan 10 haneli olmalı.")
    .transform((value) => (value ? `+90${value}` : null)),
  terms: z.literal("on", { error: "Üyelik sözleşmesini ve KVKK aydınlatma metnini kabul etmelisiniz." }),
  marketing: z.string().optional(),
});

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Şifrenizi girin.").max(128) });

async function requestFingerprint(email: string) {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || requestHeaders.get("x-real-ip") || "unknown";
  return {
    rateKey: `${email}:${ip}`,
    ipHash: createHash("sha256").update(ip).digest("hex"),
    userAgent: requestHeaders.get("user-agent") || undefined,
  };
}

// Girişten sonra dönülecek adres: yalnızca site içi yollar kabul edilir (başka siteye yönlendirme açığı olmasın).
function safeNextPath(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value.slice(0, 200);
}

async function registerActionCore(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
    phone: formData.get("phone") ?? "",
    terms: formData.get("terms"),
    marketing: formData.get("marketing") ?? undefined,
  });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const { rateKey } = await requestFingerprint(parsed.data.email);
  try {
    await enforceRateLimit({ action: "register", key: rateKey, limit: 3, windowSeconds: 3600 });
  } catch (error) {
    if (error instanceof RateLimitError) return { message: error.message };
    throw error;
  }

  const now = new Date().toISOString();
  const userId = randomUUID();
  const passwordHash = await hashPassword(parsed.data.password);
  const created = await db.transaction(async (tx) => {
    const [account] = await tx.insert(users).values({
    id: userId,
    email: parsed.data.email,
    passwordHash,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    phone: parsed.data.phone,
    role: "customer",
    status: "active",
    marketingEmailOptIn: parsed.data.marketing === "on",
    marketingSmsOptIn: false,
    totpEnabled: false,
    createdAt: now,
    updatedAt: now,
    }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (account) await enqueueNotification(tx, "registration", account.id, infoRecipients());
    return account;
  });
  if (!created) return { message: "Bu e-posta ile zaten bir hesap bulunuyor. Giriş yapmayı deneyin." };

  const delivery = await sendVerification({ id: userId, email: parsed.data.email });
  if (delivery === "sent") return { ok: true, message: "Hesap oluşturuldu. Giriş yapmadan önce e-posta adresinizi doğrulayın." };
  return { ok: true, message: isEmailDeliveryConfigured()
    ? "Hesap oluşturuldu. Doğrulama e-postası gönderilemedi. Giriş ekranından tekrar isteyebilirsiniz."
    : "Hesap oluşturuldu. Şifrenizle giriş yapabilirsiniz. E-posta adresiniz henüz doğrulanmadı." };
}

async function loginActionCore(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  const fingerprint = await requestFingerprint(parsed.data.email);
  try {
    await enforceRateLimit({ action: "login", key: fingerprint.rateKey, limit: 5, windowSeconds: 900, blockSeconds: 900 });
  } catch (error) {
    if (error instanceof RateLimitError) return { message: error.message };
    throw error;
  }

  const rows = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  const user = rows[0];
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { message: "E-posta veya şifre hatalı." };
  }
  if (user.status !== "active") return { message: "Bu hesap şu anda kullanılamıyor." };
  if (!user.emailVerifiedAt && user.role !== "customer") {
    return { message: "Giriş yapmadan önce e-posta adresinizi doğrulayın." };
  }
  if (!user.emailVerifiedAt && user.role === "customer" && isEmailDeliveryConfigured()) {
    try {
      await enforceRateLimit({ action: "email_verification_resend", key: user.id, limit: 2, windowSeconds: 600 });
    } catch (error) {
      if (error instanceof RateLimitError) return { message: "Giriş yapmadan önce e-posta adresinizi doğrulayın." };
      throw error;
    }
    const delivery = await sendVerification(user);
    return { message: delivery === "sent"
      ? "Doğrulama e-postası yeniden gönderildi. Gelen kutunuzu kontrol edin."
      : "Doğrulama e-postası gönderilemedi. Biraz sonra tekrar giriş yapmayı deneyin." };
  }

  await db.update(users).set({ lastLoginAt: new Date().toISOString(), updatedAt: new Date().toISOString() }).where(eq(users.id, user.id));
  await createSession(user.id, fingerprint);
  if (user.role !== "customer") redirect("/admin");
  redirect(safeNextPath(formData.get("next")) ?? "/hesabim?giris=ok");
}

async function requestPasswordResetActionCore(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  const generic = { ok: true, message: "Bu adresle bir hesap varsa şifre yenileme bağlantısı gönderildi." };
  if (!parsed.success) return generic;
  if (!isEmailDeliveryConfigured()) return { message: "Şifre yenileme e-postası şu anda kullanılamıyor." };
  const { rateKey } = await requestFingerprint(parsed.data);
  try {
    await enforceRateLimit({ action: "password_reset_request", key: rateKey, limit: 3, windowSeconds: 3600, blockSeconds: 3600 });
  } catch (error) {
    if (error instanceof RateLimitError) return { message: "Güvenlik nedeniyle daha sonra tekrar deneyin." };
    throw error;
  }
  const user = (await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data)).limit(1))[0];
  if (!user) return generic;

  const token = createSessionToken();
  const now = new Date();
  await db.insert(accountTokens).values({
    id: randomUUID(), userId: user.id, type: "password_reset", tokenHash: hashSessionToken(token),
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000).toISOString(), createdAt: now.toISOString(),
  });
  const resetUrl = `${process.env.APP_URL || "http://localhost:3000"}/hesabim/sifre-yenile?token=${encodeURIComponent(token)}`;
  try {
    const email = (await getLocale()) === "en"
      ? { subject: "CLERIS password reset", text: `Open this link within 1 hour to reset your password: ${resetUrl}` }
      : { subject: "CLERIS şifre yenileme", text: `Şifrenizi yenilemek için bu bağlantıyı 1 saat içinde açın: ${resetUrl}` };
    await sendEmail({ to: parsed.data, ...email });
  } catch {
    // Do not expose provider configuration or account existence to the browser.
  }
  return generic;
}

async function resetPasswordActionCore(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  let input: { token: string; password: string };
  try {
    input = parsePasswordResetSubmission({ token: formData.get("token"), password: formData.get("password"), confirmPassword: formData.get("confirmPassword") });
  } catch (error) {
    // Şema hatasında ham JSON yerine ilk anlaşılır mesaj gösterilir.
    const message = error instanceof z.ZodError ? error.issues[0]?.message : error instanceof Error ? error.message : null;
    return { message: message || "Şifre yenileme bilgileri geçersiz." };
  }
  try {
    await enforceRateLimit({ action: "password_reset_submit", key: hashSessionToken(input.token), limit: 5, windowSeconds: 3600, blockSeconds: 3600 });
  } catch (error) {
    if (error instanceof RateLimitError) return { message: "Güvenlik nedeniyle daha sonra tekrar deneyin." };
    throw error;
  }
  const record = (await db.select({ id: accountTokens.id, userId: accountTokens.userId }).from(accountTokens).where(and(eq(accountTokens.type, "password_reset"), eq(accountTokens.tokenHash, hashSessionToken(input.token)), isNull(accountTokens.consumedAt), gt(accountTokens.expiresAt, new Date().toISOString()))).limit(1))[0];
  if (!record) return { message: "Şifre yenileme bağlantısı geçersiz veya süresi dolmuş." };
  const now = new Date().toISOString();
  await db.batch([
    db.update(users).set({ passwordHash: await hashPassword(input.password), updatedAt: now }).where(eq(users.id, record.userId)),
    db.update(accountTokens).set({ consumedAt: now }).where(and(eq(accountTokens.userId, record.userId), eq(accountTokens.type, "password_reset"), isNull(accountTokens.consumedAt))),
    db.delete(sessions).where(eq(sessions.userId, record.userId)),
  ]);
  return { ok: true, message: "Şifreniz yenilendi. Güvenlik için tüm oturumlar kapatıldı; yeni şifrenizle giriş yapın." };
}

// Dışa açılan işlemler: sonuç mesajları seçili dile çevrilerek döner (giriş başarılıysa yönlendirme olur).
async function localized(core: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>, state: AuthFormState, formData: FormData) {
  return localizeFormState(await core(state, formData), await getLocale());
}

export async function registerAction(state: AuthFormState, formData: FormData) {
  return localized(registerActionCore, state, formData);
}

export async function loginAction(state: AuthFormState, formData: FormData) {
  return localized(loginActionCore, state, formData);
}

export async function requestPasswordResetAction(state: AuthFormState, formData: FormData) {
  return localized(requestPasswordResetActionCore, state, formData);
}

export async function resetPasswordAction(state: AuthFormState, formData: FormData) {
  return localized(resetPasswordActionCore, state, formData);
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/");
}
