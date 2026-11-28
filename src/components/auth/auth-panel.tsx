"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { loginAction, registerAction, type AuthFormState } from "@/app/hesabim/actions";
import { Toast } from "@/components/feedback/toast";
import { useT } from "@/i18n/client";

type Mode = "login" | "register";
const initialState: AuthFormState = {};

// Hesap ekranı (Void düzeni): giriş formu doğrudan açılır, "Kayıt Ol" aynı yerde kayıt formuna geçer.
export function AuthPanel({ initialMode = "login", notice, next }: { initialMode?: Mode; notice?: { text: string; ok: boolean }; next?: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  return (
    <section className="auth-page">
      <div className="auth-box">
        {mode === "login" ? <LoginView onRegister={() => setMode("register")} notice={notice} next={next} /> : <RegisterView onLogin={() => setMode("login")} />}
      </div>
    </section>
  );
}

function LoginView({ onRegister, notice, next }: { onRegister: () => void; notice?: { text: string; ok: boolean }; next?: string }) {
  const [state, action, pending] = useActionState(loginAction, initialState);
  const t = useT();
  return (
    <form action={action} className="auth-form" noValidate>
      <h1 className="auth-title">{t.auth.loginTitle}</h1>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {notice ? <p className={notice.ok ? "auth-notice auth-notice-success" : "auth-notice"} role="status">{notice.text}</p> : null}
      <Field name="email" label={t.auth.email} type="email" autoComplete="email" error={state.errors?.email?.[0]} />
      <PasswordField name="password" label={t.auth.password} autoComplete="current-password" error={state.errors?.password?.[0]} />
      {state.message ? <p className="auth-error" role="alert">{state.message}</p> : null}
      <button type="submit" className="auth-submit" disabled={pending}>{pending ? t.auth.loggingIn : t.auth.login}</button>
      <div className="auth-links">
        <Link href="/hesabim/sifremi-unuttum">{t.auth.forgot}</Link>
        <button type="button" onClick={onRegister}>{t.auth.register}</button>
      </div>
    </form>
  );
}

function RegisterView({ onLogin }: { onLogin: () => void }) {
  const [state, action, pending] = useActionState(registerAction, initialState);
  const t = useT();
  return (
    <form action={action} className="auth-form" noValidate>
      {state.ok ? <Toast message={t.common.success} /> : null}
      <h1 className="auth-title">{t.auth.registerTitle}</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="firstName" label={t.auth.firstName} autoComplete="given-name" error={state.errors?.firstName?.[0]} />
        <Field name="lastName" label={t.auth.lastName} autoComplete="family-name" error={state.errors?.lastName?.[0]} />
      </div>
      <Field name="email" label={t.auth.emailRequired} type="email" autoComplete="email" error={state.errors?.email?.[0]} />
      <PasswordField name="password" label={t.auth.password} autoComplete="new-password" error={state.errors?.password?.[0]} hint={t.auth.passwordHint} />
      <div>
        <div className="auth-phone">
          <span aria-hidden="true">+90</span>
          <label htmlFor="register-phone" className="sr-only">{t.auth.phone}</label>
          <input id="register-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="5xx xxx xx xx" aria-invalid={Boolean(state.errors?.phone)} />
        </div>
        {state.errors?.phone?.[0] ? <p className="auth-field-error">{state.errors.phone[0]}</p> : null}
      </div>
      <label className="auth-check">
        <input type="checkbox" name="marketing" />
        <span>
          {t.auth.marketingBefore}<LegalLink slug="ticari-elektronik-ileti-onayi">{t.auth.marketingLink}</LegalLink>{t.auth.marketingAfter}
        </span>
      </label>
      <label className="auth-check">
        <input type="checkbox" name="terms" required />
        <span>
          <LegalLink slug="uyelik-sozlesmesi">{t.auth.termsMembership}</LegalLink>{t.auth.termsAnd}<LegalLink slug="kvkk-aydinlatma-metni">{t.auth.termsKvkk}</LegalLink>{t.auth.termsAfter}
        </span>
      </label>
      {state.errors?.terms?.[0] ? <p className="auth-field-error">{state.errors.terms[0]}</p> : null}
      {state.message ? <p className={state.ok ? "auth-notice auth-notice-success" : "auth-error"} role="status">{state.message}</p> : null}
      <button type="submit" className="auth-submit" disabled={pending}>{pending ? t.auth.registering : t.auth.register}</button>
      <button type="button" className="auth-secondary" onClick={onLogin}>{t.auth.login}</button>
    </form>
  );
}

function LegalLink({ slug, children }: { slug: string; children: React.ReactNode }) {
  return <Link href={`/sozlesmeler/${slug}`} target="_blank" className="auth-legal">{children}</Link>;
}

function Field({ name, label, type = "text", autoComplete, error }: { name: string; label: string; type?: string; autoComplete: string; error?: string }) {
  const id = `auth-${name}`;
  return (
    <div>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input id={id} name={name} type={type} autoComplete={autoComplete} placeholder={label} required className="auth-input" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
      {error ? <p id={`${id}-error`} className="auth-field-error">{error}</p> : null}
    </div>
  );
}

function PasswordField({ name, label, autoComplete, error, hint }: { name: string; label: string; autoComplete: string; error?: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  const t = useT();
  const id = `auth-${name}`;
  return (
    <div>
      <div className="auth-password">
        <label htmlFor={id} className="sr-only">{label}</label>
        <input id={id} name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} placeholder={label} required className="auth-input" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
        <button type="button" onClick={() => setShown((value) => !value)} aria-label={shown ? t.auth.hidePassword : t.auth.showPassword} aria-pressed={shown}>
          {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
      {error ? <p id={`${id}-error`} className="auth-field-error">{error}</p> : hint ? <p className="auth-hint">{hint}</p> : null}
    </div>
  );
}
