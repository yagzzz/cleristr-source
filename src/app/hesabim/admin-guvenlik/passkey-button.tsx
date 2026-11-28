"use client";

import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";
import {
  beginPasskeyAuthentication, beginPasskeyRegistration, finishPasskeyAuthentication, finishPasskeyRegistration,
} from "./passkey-actions";

export function PasskeyButton({ mode }: { mode: "register" | "authenticate" }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    setPending(true);
    setMessage("");
    try {
      if (mode === "register") {
        const optionsJSON = await beginPasskeyRegistration();
        await finishPasskeyRegistration(await startRegistration({ optionsJSON }));
        setMessage("Geçiş anahtarı eklendi.");
      } else {
        const optionsJSON = await beginPasskeyAuthentication();
        await finishPasskeyAuthentication(await startAuthentication({ optionsJSON }));
        window.location.assign("/admin");
      }
    } catch {
      setMessage("Geçiş anahtarı işlemi tamamlanamadı. Doğrulama uygulamanı da kullanabilirsin.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="mt-6">
      <button className="secondary-button" type="button" disabled={pending} onClick={submit}>
        {mode === "register" ? "Geçiş anahtarı ekle" : "Geçiş anahtarıyla doğrula"}
      </button>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </div>
  );
}
