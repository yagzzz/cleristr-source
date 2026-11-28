import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPanel } from "@/components/auth/auth-panel";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/modules/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).meta.register, robots: { index: false, follow: false } };
}

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/hesabim");
  return <AuthPanel initialMode="register" />;
}
