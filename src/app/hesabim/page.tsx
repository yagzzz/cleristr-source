import type { Metadata } from "next";
import Link from "next/link";
import { Heart, LogOut } from "lucide-react";
import { logoutAction } from "./actions";
import { getCurrentUser } from "@/modules/auth/session";
import { AuthPanel } from "@/components/auth/auth-panel";
import { Toast } from "@/components/feedback/toast";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.account, robots: { index: false, follow: false } };
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ giris?: string }> }) {
  const [user, { giris }, t] = await Promise.all([getCurrentUser(), searchParams, getT()]);
  if (!user) return <AuthPanel initialMode="login" />;

  return (
    <section className="site-container py-10 sm:py-16">
      {giris === "ok" ? <Toast message={t.common.success} /> : null}
      <div className="section-head">
        <div>
          <p className="eyebrow mb-3 text-muted">{t.account.eyebrow}</p>
          <h1 className="pdp-title">{t.account.hello(user.firstName)}</h1>
          <p className="mt-2 text-sm text-muted">{user.email}</p>
        </div>
        <form action={logoutAction}><button type="submit" className="secondary-button"><LogOut size={17} aria-hidden="true" /> {t.account.logout}</button></form>
      </div>
      {!user.emailVerifiedAt ? <p className="auth-notice mt-6">{t.account.unverified}</p> : null}
      <p className="mt-8 max-w-2xl text-sm leading-6 text-muted">{t.account.note}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/favoriler" className="account-tile">
          <Heart aria-hidden="true" />
          <span className="account-tile-title">{t.account.wishlist}</span>
          <span className="text-sm text-muted">{t.account.wishlistNote}</span>
        </Link>
      </div>
    </section>
  );
}
