"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { InterfaceCopy } from "@/i18n/locale";

const STORAGE_KEY = "cleris_theme";

// Tek tıkla açık/koyu tema. Varsayılan açıktır; yalnızca kullanıcının seçimi saklanır.
export function ThemeSwitch({ label, copy }: { label: string; copy: Pick<InterfaceCopy, "themeLight" | "themeDark"> }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setDark(document.documentElement.dataset.theme === "dark"));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function toggle() {
    const next = dark ? "light" : "dark";
    setDark(!dark);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={dark ? copy.themeDark : copy.themeLight}
      className="theme-toggle"
      onClick={toggle}
    >
      <span className="theme-toggle-knob" aria-hidden="true" />
      <span className="theme-toggle-icon" data-active={!dark} aria-hidden="true"><Sun /></span>
      <span className="theme-toggle-icon" data-active={dark} aria-hidden="true"><Moon /></span>
    </button>
  );
}
