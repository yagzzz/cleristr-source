"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type AuthFormState } from "@/app/hesabim/actions";
import { useT } from "@/i18n/client";

const initialState: AuthFormState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initialState);
  const t = useT();
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="token" value={token} />
      <label htmlFor="reset-password" className="sr-only">{t.auth.newPassword}</label>
      <input id="reset-password" name="password" type="password" required autoComplete="new-password" placeholder={t.auth.newPassword} className="auth-input" />
      <label htmlFor="reset-confirm" className="sr-only">{t.auth.newPasswordAgain}</label>
      <input id="reset-confirm" name="confirmPassword" type="password" required autoComplete="new-password" placeholder={t.auth.newPasswordAgain} className="auth-input" />
      <p className="auth-hint">{t.auth.resetHint}</p>
      {state.message ? <p role="status" className={state.ok ? "auth-notice auth-notice-success" : "auth-error"}>{state.message}</p> : null}
      {state.ok ? (
        <Link href="/hesabim/giris" className="auth-submit grid place-items-center">{t.auth.loginWithNew}</Link>
      ) : (
        <button type="submit" disabled={pending} className="auth-submit">{pending ? t.auth.resetting : t.auth.reset}</button>
      )}
    </form>
  );
}
