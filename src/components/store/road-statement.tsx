"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";

// "Yeni parçalar yolda" sayfa içi kopyası. Footer'daki kopyanın (data-road-target) hizasına gelince kaydırmaya karşı sabitlenir.
// Footer açılırken sayfanın alt kenarı yazının üzerinden geçer: kenarın üstünde bu kopya, altında footer'daki kopya görünür.
// Sayfa (main) taşanı kırptığı için renk değişimi panelin çizgisiyle birlikte ilerler.
export function RoadStatement({ href, label }: { href: string; label: string }) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Footer yalnızca yeterince uzun ekranlarda sabit (sticky) durur; efekt de yalnızca orada çalışır.
    const stickyFooter = window.matchMedia("(min-height: 640px)");
    let shift = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const target = document.querySelector<HTMLElement>("[data-road-target]");
      if (!target || !stickyFooter.matches) {
        shift = 0;
        element.style.transform = "";
        return;
      }
      const naturalTop = element.getBoundingClientRect().top - shift;
      shift = Math.max(0, target.getBoundingClientRect().top - naturalTop);
      element.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : "";
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    stickyFooter.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      stickyFooter.removeEventListener("change", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <Link ref={ref} href={href} className="footer-statement road-statement">
      <span>{label}</span>
      <ArrowUpRight className="footer-statement-arrow" aria-hidden="true" />
    </Link>
  );
}
