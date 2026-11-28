"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const ANIM_SRC = { light: "/media/brand/cleris-anim-black.webp", dark: "/media/brand/cleris-anim-white.webp" };
// Animasyon 82 kare × 17 ms ≈ 1,39 sn; biraz pay bırakılır. Son kare statik logoyla birebir aynıdır.
const ANIM_MS = 1450;
const COOLDOWN_MS = 5000;
const INTRO_KEY = "cleris_logo_intro";

// Üst çubuk logosu: masaüstünde fare gelince yazılma animasyonu bir kez oynar (bittikten sonra 5 sn bekleme),
// dokunmatik cihazlarda ziyaret başına bir kez girişte oynar. Hareket azaltma açıksa hiç oynamaz.
export function LogoMark() {
  const blobs = useRef<Partial<Record<"light" | "dark", Blob>>>({});
  const busy = useRef(false);
  const cooldownUntil = useRef(0);
  const [animUrl, setAnimUrl] = useState<string | null>(null);
  const [animReady, setAnimReady] = useState(false);

  const play = useCallback(() => {
    if (busy.current || Date.now() < cooldownUntil.current) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    const onDarkBar = Boolean(document.querySelector('.topbar[data-tone="dark"]'));
    const theme = onDarkBar || document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const blob = blobs.current[theme];
    if (!blob) return false;
    busy.current = true;
    // Her oynatmada yeni bir adres: tarayıcı animasyonu baştan başlatır, dosya yeniden indirilmez.
    setAnimReady(false);
    setAnimUrl(URL.createObjectURL(blob));
    return true;
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      await Promise.all(
        (Object.keys(ANIM_SRC) as Array<keyof typeof ANIM_SRC>).map(async (theme) => {
          try {
            const response = await fetch(ANIM_SRC[theme]);
            if (response.ok) blobs.current[theme] = await response.blob();
          } catch {}
        }),
      );
      if (cancelled) return;
      const touchOnly = window.matchMedia("(hover: none)").matches;
      let seen = true;
      try {
        seen = window.sessionStorage.getItem(INTRO_KEY) === "1";
      } catch {}
      if (touchOnly && !seen && play()) {
        try {
          window.sessionStorage.setItem(INTRO_KEY, "1");
        } catch {}
      }
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [play]);

  useEffect(() => {
    if (!animUrl || !animReady) return;
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(animUrl);
      setAnimUrl(null);
      setAnimReady(false);
      busy.current = false;
      cooldownUntil.current = Date.now() + COOLDOWN_MS;
    }, ANIM_MS);
    return () => window.clearTimeout(timer);
  }, [animUrl, animReady]);

  function onEnter() {
    if (window.matchMedia("(hover: hover)").matches) play();
  }

  return (
    <span className="logo-mark" data-playing={animReady ? "true" : "false"} onMouseEnter={onEnter}>
      <Image src="/media/brand/cleris-black.webp" alt="CLERIS" fill sizes="120px" className="logo-static logo-light object-contain" priority />
      <Image src="/media/brand/cleris-white.webp" alt="" fill sizes="120px" className="logo-static logo-dark object-contain" priority aria-hidden="true" />
      {animUrl ? (
        // Blob adresi kullanıldığı için next/image yerine düz img; yüklenince statik logo gizlenir, bitince geri gelir.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={animUrl} alt="" aria-hidden="true" className="logo-anim" onLoad={() => setAnimReady(true)} />
      ) : null}
    </span>
  );
}
