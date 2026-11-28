"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction, type AuthFormState } from "@/app/hesabim/actions";
import { useT } from "@/i18n/client";

const initialState: AuthFormState = {};

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, initialState);
  const t = useT();
  return (
    <form action={action} className="auth-form">
      <label htmlFor="forgot-email" className="sr-only">{t.auth.email}</label>
      <input id="forgot-email" name="email" type="email" required autoComplete="email" placeholder={t.auth.email} className="auth-input" />
      <p className="auth-hint">{t.auth.forgotPrivacy}</p>
      {state.message ? <p role="status" className={state.ok ? "auth-notice auth-notice-success" : "auth-error"}>{state.message}</p> : null}
      <button type="submit" disabled={pending} className="auth-submit">{pending ? t.auth.sendingLink : t.auth.sendLink}</button>
      <div className="auth-links justify-center"><Link href="/hesabim/giris">{t.auth.backToLogin}</Link></div>
    </form>
  );
}
