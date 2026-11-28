"use client";

import { useActionState } from "react";
import { createAdminInvite } from "./actions";

export function InviteForm({ roles }: { roles: { id: string; name: string }[] }) {
  const [result, action, pending] = useActionState(createAdminInvite, {});
  return (
    <form action={action} className="grid gap-3 border border-black/15 p-4">
      <h2 className="text-xl font-bold">Yönetici daveti</h2>
      <label>E-posta<input className="admin-input" name="email" type="email" required /></label>
      <label>Davet rolü<select className="admin-input" name="roleId" required>
        <option value="">Rol seç</option>
        {roles.map((role) => <option value={role.id} key={role.id}>{role.name}</option>)}
      </select></label>
      <button type="submit" className="secondary-button justify-self-start" disabled={pending || !roles.length}>Davet bağlantısı oluştur</button>
      {result.error && <p role="alert">{result.error}</p>}
      {result.link && <label>Tek kullanımlık bağlantı<input className="admin-input" readOnly value={result.link} /></label>}
    </form>
  );
}
