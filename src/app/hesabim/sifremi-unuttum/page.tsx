import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.forgot, robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const t = await getT();
  return (
    <section className="auth-page">
      <div className="auth-box">
        <h1 className="auth-title">{t.auth.forgotTitle}</h1>
        <p className="mb-5 text-center text-sm leading-6 text-muted">{t.auth.forgotText}</p>
        <ForgotPasswordForm />
      </div>
    </section>
  );
}
