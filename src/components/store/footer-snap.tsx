"use client";

import { useEffect } from "react";

// Footer perdesi yarı açık kalmaz: kaydırma footer'ın açılma bölgesinde bırakılırsa sayfa yumuşakça
// bir uca oturur. Aşağı yönde footer tamamen açılır, yukarı yönde tamamen kapanır.
// Footer yalnızca yeterince uzun ekranlarda sabit (perde) durduğu için davranış orada çalışır.
const STICKY_FOOTER = "(min-height: 640px)";
const IDLE_MS = 140;

// Yavaş başlayıp hızlanan, yavaşlayarak oturan eğri.
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function FooterSnap() {
  useEffect(() => {
    const sticky = window.matchMedia(STICKY_FOOTER);
    let lastY = window.scrollY;
    let direction: 1 | -1 = 1;
    let animation = 0;
    let idle = 0;

    const zone = () => {
      const footer = document.querySelector<HTMLElement>(".site-footer");
      if (!footer) return null;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const start = end - footer.offsetHeight;
      return start > 0 ? { start, end } : null;
    };

    const stop = () => {
      if (animation) window.cancelAnimationFrame(animation);
      animation = 0;
    };

    // Tarayıcının kısa "smooth" kaydırması yerine mesafeye göre 0,7–1,2 sn süren yumuşak kayma.
    const glide = (target: number) => {
      const from = window.scrollY;
      const distance = target - from;
      const duration = Math.min(1200, Math.max(700, Math.abs(distance) * 1.6));
      const begin = performance.now();
      const frame = (now: number) => {
        const progress = Math.min(1, (now - begin) / duration);
        // Sitede scroll-behavior: smooth açık; her kare anında konumlanmalı, yoksa iki kaydırma çakışır.
        window.scrollTo({ top: from + distance * ease(progress), behavior: "instant" });
        lastY = window.scrollY;
        animation = progress < 1 ? window.requestAnimationFrame(frame) : 0;
      };
      animation = window.requestAnimationFrame(frame);
    };

    const settle = () => {
      idle = 0;
      if (animation || !sticky.matches) return;
      const range = zone();
      if (!range) return;
      const y = window.scrollY;
      // Uçlara çok yakınsa zaten yerindedir.
      if (y <= range.start + 2 || y >= range.end - 2) return;
      const target = direction > 0 ? range.end : range.start;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) window.scrollTo({ top: target, behavior: "instant" });
      else glide(target);
    };

    const onScroll = () => {
      if (animation) return;
      const y = window.scrollY;
      if (y !== lastY) direction = y > lastY ? 1 : -1;
      lastY = y;
      window.clearTimeout(idle);
      idle = window.setTimeout(settle, IDLE_MS);
    };

    // Kullanıcı kayma sırasında araya girerse kontrol hemen ona geçer.
    const interrupt = () => stop();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt);
      window.removeEventListener("keydown", interrupt);
      window.clearTimeout(idle);
      stop();
    };
  }, []);

  return null;
}
