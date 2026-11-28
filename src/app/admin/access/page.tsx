import { needsAdminMfa } from "@/modules/auth/admin-mfa";
import { asc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { adminRoles } from "@/db/schema";
import { allPermissions, type Permission } from "@/modules/auth/permissions";
import { getCurrentUser } from "@/modules/auth/session";
import { assignRole, saveRole, setPermissionOverride } from "./actions";
import { InviteForm } from "./invite-form";

function RoleForm({ role }: { role?: typeof adminRoles.$inferSelect }) {
  const selected = new Set<Permission>(role?.permissions ?? []);
  return (
    <form action={saveRole} className="grid gap-3 border border-black/15 p-4">
      {role && <input type="hidden" name="id" value={role.id} />}
      <label>Rol adı<input className="admin-input" name="name" required maxLength={80} defaultValue={role?.name} /></label>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">İzinler</legend>
        {allPermissions.map((permission) => (
          <label key={permission} className="flex gap-2 text-sm">
            <input type="checkbox" name="permission" value={permission} defaultChecked={selected.has(permission)} />
            {permission}
          </label>
        ))}
      </fieldset>
      <button type="submit" className="secondary-button justify-self-start">{role ? "Rolü kaydet" : "Rol oluştur"}</button>
    </form>
  );
}

export default async function AccessPage() {
  const actor = await getCurrentUser();
  if (actor?.role !== "owner") redirect("/admin");
  if (await needsAdminMfa(actor)) redirect("/hesabim/admin-guvenlik");
  const roles = await db.select().from(adminRoles).orderBy(asc(adminRoles.name));
  return (
    <main className="site-container grid gap-6 py-8">
      <h1 className="text-3xl font-black">Roller ve izinler</h1>
      <p className="text-sm text-muted">Özel rol, hesabın temel rolüne izin ekler. Kullanıcı kuralı iki rolün izinlerinden önce uygulanır.</p>
      <section className="grid gap-3">
        <h2 className="text-xl font-bold">Özel roller</h2>
        <RoleForm />
        {roles.map((role) => <RoleForm key={role.id} role={role} />)}
      </section>
      <InviteForm roles={roles.filter((role) => role.permissions.includes("admin.access"))} />
      <form action={assignRole} className="grid gap-3 border border-black/15 p-4">
        <h2 className="text-xl font-bold">Hesaba özel rol ata</h2>
        <label>Hesap e-postası<input className="admin-input" name="email" type="email" required /></label>
        <label>Rol<select className="admin-input" name="roleId">
          <option value="">Özel rolü kaldır</option>
          {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select></label>
        <button type="submit" className="secondary-button justify-self-start">Rol atamasını kaydet</button>
      </form>
      <form action={setPermissionOverride} className="grid gap-3 border border-black/15 p-4">
        <h2 className="text-xl font-bold">Kullanıcıya özel izin</h2>
        <label>Hesap e-postası<input className="admin-input" name="email" type="email" required /></label>
        <label>İzin<select className="admin-input" name="permission">
          {allPermissions.map((permission) => <option key={permission}>{permission}</option>)}
        </select></label>
        <label>Kural<select className="admin-input" name="effect">
          <option value="inherit">Rol kararını kullan</option>
          <option value="allow">İzin ver</option>
          <option value="deny">Engelle</option>
        </select></label>
        <button type="submit" className="secondary-button justify-self-start">İzin kuralını kaydet</button>
      </form>
    </main>
  );
}
