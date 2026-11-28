import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.reset, robots: { index: false, follow: false } };
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [{ token }, t] = await Promise.all([searchParams, getT()]);
  const valid = Boolean(token && /^[A-Za-z0-9_-]{43}$/.test(token));
  return (
    <section className="auth-page">
      <div className="auth-box">
        <h1 className="auth-title">{t.auth.resetTitle}</h1>
        <p className="mb-5 text-center text-sm leading-6 text-muted">{t.auth.resetText}</p>
        {valid ? (
          <ResetPasswordForm token={token!} />
        ) : (
          <div className="auth-form">
            <p className="auth-notice" role="alert">{t.auth.resetInvalid}</p>
            <Link href="/hesabim/sifremi-unuttum" className="auth-submit grid place-items-center">{t.auth.requestNew}</Link>
          </div>
        )}
      </div>
    </section>
  );
}
