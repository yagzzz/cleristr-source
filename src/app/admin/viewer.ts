import "server-only";
import { redirect } from "next/navigation";
import { needsAdminMfa } from "@/modules/auth/admin-mfa";
import { getAdminPermissions } from "@/modules/auth/admin-permissions";
import type { Permission } from "@/modules/auth/permissions";
import { getCurrentUser } from "@/modules/auth/session";

export async function getAdminViewer(permission?: Permission) {
  const user = await getCurrentUser();
  if (!user) redirect("/hesabim/giris?next=/admin");
  const permissions = await getAdminPermissions(user);
  if (!permissions.has("admin.access")) redirect("/");
  if (await needsAdminMfa(user)) redirect("/hesabim/admin-guvenlik");
  if (permission && !permissions.has(permission)) redirect("/admin");
  return { user, permissions };
}
