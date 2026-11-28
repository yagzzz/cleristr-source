import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPanel } from "@/components/auth/auth-panel";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/modules/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.login, robots: { index: false, follow: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ verified?: string; oauth?: string; next?: string }> }) {
  const [{ verified, oauth, next }, user, t] = await Promise.all([searchParams, getCurrentUser(), getT()]);
  if (user) redirect(next?.startsWith("/") && !next.startsWith("//") ? next : "/hesabim");
  const notices: Record<string, { text: string; ok: boolean }> = {
    "verified:1": { text: t.auth.verified, ok: true },
    "verified:invalid": { text: t.auth.verifyInvalid, ok: false },
    "oauth:unavailable": { text: t.auth.oauthUnavailable, ok: false },
    "oauth:failed": { text: t.auth.oauthFailed, ok: false },
    "next:/checkout": { text: t.auth.checkoutNotice, ok: true },
  };
  const notice = notices[`verified:${verified}`] ?? notices[`oauth:${oauth}`] ?? notices[`next:${next}`];
  return <AuthPanel initialMode="login" notice={notice} next={next} />;
}
