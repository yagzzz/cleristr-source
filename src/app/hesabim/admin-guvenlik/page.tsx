import type { Metadata } from "next";
import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { generateURI } from "otplib";
import { toDataURL } from "qrcode";
import { needsAdminMfa, openSecret, readPendingSetup, setupCookie } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import { getCurrentUser } from "@/modules/auth/session";
import { beginSetup, confirmCode, dismissRecoveryCodes, redeemRecoveryCode } from "./actions";
import { PasskeyButton } from "./passkey-button";

export const metadata: Metadata = { title: "Yönetici doğrulaması", robots: { index: false, follow: false } };

export default async function AdminSecurityPage({ searchParams }: { searchParams: Promise<{ error?: string; recovery?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/hesabim/giris?next=/hesabim/admin-guvenlik");
  if (!(await getAdminPermissions(user)).has("admin.access")) redirect("/");
  const { error, recovery } = await searchParams;
  const jar = await cookies();
  const pending = user.totpEnabled ? null : readPendingSetup(jar.get(setupCookie)?.value, user.sessionId);
  const qr = pending ? await toDataURL(generateURI({ issuer: "Cleris", label: user.email, secret: pending }), { width: 208 }) : null;
  const configured = /^[a-fA-F0-9]{64}$/.test(process.env.ADMIN_TOTP_KEY ?? "");
  const passkeyMode = user.totpEnabled ? await needsAdminMfa(user) ? "authenticate" : "register" : null;
  const sealedCodes = recovery === "1" && user.totpEnabled ? jar.get("cleris_admin_recovery")?.value : undefined;
  let codes: string[] = [];
  if (sealedCodes) {
    try {
      codes = openSecret(sealedCodes, `recovery:${user.sessionId}`).split(",");
    } catch {
      codes = [];
    }
  }

  return (
    <main className="site-container max-w-xl py-10">
      <h1 className="mb-4 text-3xl font-black">Yönetici doğrulaması</h1>
      {!configured && <p role="alert">İki adımlı doğrulama için sunucuda şifreleme anahtarı ayarlanmalı.</p>}
      {error && <p role="alert" className="mb-4">{error === "password" ? "Mevcut parola doğrulanamadı." : "Kod geçersiz veya daha önce kullanılmış."}</p>}
      {codes.length > 0 ? (
        <form action={dismissRecoveryCodes} className="grid gap-4">
          <h2 className="text-xl font-bold">Kurtarma kodları</h2>
          <p>Kodları güvenli bir yere kaydet. Her kod yalnızca bir kez kullanılabilir.</p>
          <ul className="grid gap-2 sm:grid-cols-2">{codes.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
          <button type="submit" className="primary-button justify-self-start">Kodları kaydettim</button>
        </form>
      ) : configured && (user.totpEnabled || pending ? (
        <form action={confirmCode} className="grid gap-4">
          {qr && <Image src={qr} width={208} height={208} unoptimized alt="Doğrulama uygulaması kurulum QR kodu" />}
          {pending && <p>Doğrulama uygulamana zaman tabanlı bir hesap ekle ve şu kurulum anahtarını gir: <code className="break-all">{pending}</code></p>}
          <label>Altı haneli kod<input className="admin-input" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required /></label>
          <button className="primary-button justify-self-start" type="submit">Doğrula</button>
        </form>
      ) : (
        <form action={beginSetup} className="grid gap-4">
          <p>Yönetim paneline doğrulama uygulamasıyla giriş yapmak için önce mevcut parolanı doğrula.</p>
          <label>Mevcut parola<input className="admin-input" type="password" name="password" autoComplete="current-password" required maxLength={256} /></label>
          <button className="primary-button justify-self-start" type="submit">Kurulumu başlat</button>
        </form>
      ))}
      {user.totpEnabled && !codes.length && (
        <form action={redeemRecoveryCode} className="mt-8 grid gap-4 border-t border-black/15 pt-6">
          <label>Kurtarma kodu<input className="admin-input" name="recoveryCode" autoComplete="off" required maxLength={24} /></label>
          <button type="submit" className="secondary-button justify-self-start">Kurtarma kodunu kullan</button>
        </form>
      )}
      {passkeyMode && !codes.length && <PasskeyButton mode={passkeyMode} />}
    </main>
  );
}
