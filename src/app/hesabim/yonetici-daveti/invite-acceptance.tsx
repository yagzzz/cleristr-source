"use client";

import { useActionState, useSyncExternalStore } from "react";
import { acceptInvite } from "./actions";

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function InviteAcceptance() {
  const token = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const [state, action, pending] = useActionState(acceptInvite, {});
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <label>Yeni parola<input className="admin-input" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <label>Parolayı doğrula<input className="admin-input" name="confirmPassword" type="password" autoComplete="new-password" required /></label>
      {state.error && <p role="alert">{state.error}</p>}
      <button className="primary-button justify-self-start" type="submit" disabled={!token || pending}>Daveti kabul et</button>
    </form>
  );
}
