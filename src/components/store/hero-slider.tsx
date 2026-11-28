"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { SliderArrow } from "./slider-arrow";

type VideoSource = { mp4: string; webm: string; poster: string };
// Slayt görsel ya da video olabilir. Video slaytı masaüstü (yatay) ve telefon (dikey) için ayrı dosya alır.
export type HeroSlide = {
  alt: string;
  src?: string;
  video?: { desktop: VideoSource; mobile: VideoSource };
  position?: string;
  className?: string;
  content?: React.ReactNode;
  // Koyu zeminli slaytta üst çubuk açık renk moduna geçer.
  tone?: "dark" | "light";
};

const INTERVAL_MS = 5000;
const MOBILE_QUERY = "(max-width: 767px)";

// Tam ekran karşılama slaytı. Video slaytı görününce baştan sessiz oynar, bitince bir sonraki slayta geçer.
// Görsel slaytlar yalnızca fare üzerindeyken 5 sn'de bir kayar; fareyle sürüklenebilir, dokunmatikte parmakla kaydırılır.
export function HeroSlider({ slides, label }: { slides: HeroSlide[]; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const drag = useRef<{ startX: number; startLeft: number; moved: boolean } | null>(null);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [active, setActive] = useState(0);
  // Hangi video dosyasının yükleneceği tarayıcıda belli olur; o ana kadar yalnızca kapak karesi görünür.
  const [mobile, setMobile] = useState<boolean | null>(null);
  const t = useT();

  function goTo(index: number, smooth = true) {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: index * track.clientWidth, behavior: smooth && !reduce ? "smooth" : "auto" });
  }

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const sync = () => setMobile(query.matches);
    const frame = window.requestAnimationFrame(sync);
    query.addEventListener("change", sync);
    // Hareket azaltma açıksa açılış videosu atlanır, doğrudan ilk görsel slayttan başlanır.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && slides[0]?.video && slides.length > 1) {
      const track = trackRef.current;
      if (track) track.scrollTo({ left: track.clientWidth, behavior: "auto" });
    }
    return () => {
      window.cancelAnimationFrame(frame);
      query.removeEventListener("change", sync);
    };
  }, [slides]);

  // Görünen slaytı kaydırma konumundan izler.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        setActive(Math.round(track.scrollLeft / track.clientWidth));
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Video slaytı görününce baştan oynar, başka slayta geçilince durur.
  useEffect(() => {
    if (mobile === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    videoRefs.current.forEach((video, index) => {
      if (!video) return;
      if (index === active && !reduce) {
        video.currentTime = 0;
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, [active, mobile]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !hovered || dragging || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Video oynarken otomatik geçiş beklemez; video bitince kendisi geçer.
    if (slides[active]?.video) return;
    const timer = window.setInterval(() => {
      const next = (Math.round(track.scrollLeft / track.clientWidth) + 1) % slides.length;
      track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hovered, dragging, slides, active]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || !trackRef.current) return;
    drag.current = { startX: event.clientX, startLeft: trackRef.current.scrollLeft, moved: false };
    trackRef.current.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const track = trackRef.current;
    if (!state || !track) return;
    const delta = event.clientX - state.startX;
    if (Math.abs(delta) > 4) state.moved = true;
    track.scrollLeft = state.startLeft - delta;
  }

  function endDrag() {
    const state = drag.current;
    const track = trackRef.current;
    drag.current = null;
    setDragging(false);
    if (!state || !track) return;
    const delta = track.scrollLeft - state.startLeft;
    const base = Math.round(state.startLeft / track.clientWidth);
    // Sürükleme genişliğin %15'ini geçerse bir sonraki/önceki slayta geçer.
    const threshold = track.clientWidth * 0.15;
    const target = delta > threshold ? base + 1 : delta < -threshold ? base - 1 : base;
    goTo(Math.max(0, Math.min(slides.length - 1, target)));
  }

  function step(delta: number) {
    const track = trackRef.current;
    if (!track) return;
    const current = Math.round(track.scrollLeft / track.clientWidth);
    goTo((current + delta + slides.length) % slides.length);
  }

  return (
    <div className="hero-slider" onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)} onPointerLeave={() => setHovered(false)}>
      <div
        ref={trackRef}
        className="hero-track"
        data-dragging={dragging ? "true" : "false"}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {slides.map((slide, index) => {
          const source = slide.video ? (mobile ? slide.video.mobile : slide.video.desktop) : null;
          return (
            <div key={index} className={`hero-slide${slide.video ? " hero-slide-video" : ""}`} data-header-tone={slide.tone} aria-roledescription="slide" aria-label={`${index + 1} / ${slides.length}`}>
              {slide.video && source ? (
                mobile === null ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={slide.video.desktop.poster} alt={slide.alt} className="hero-video" draggable={false} />
                ) : (
                  <video
                    key={mobile ? "mobile" : "desktop"}
                    ref={(element) => {
                      videoRefs.current[index] = element;
                    }}
                    className="hero-video"
                    poster={source.poster}
                    muted
                    playsInline
                    preload="auto"
                    aria-label={slide.alt}
                    onEnded={() => slides.length > 1 && goTo((index + 1) % slides.length)}
                  >
                    <source src={source.webm} type="video/webm" />
                    <source src={source.mp4} type="video/mp4" />
                  </video>
                )
              ) : slide.src ? (
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  priority={index === 0}
                  sizes="100vw"
                  draggable={false}
                  className="object-cover"
                  style={{ objectPosition: slide.position ?? "center" }}
                />
              ) : null}
              {slide.content ? <div className={`hero-copy ${slide.className ?? ""}`}>{slide.content}</div> : null}
            </div>
          );
        })}
      </div>
      {slides.length > 1 ? (
        <>
          <SliderArrow direction="prev" label={t.common.prevImage} onClick={() => step(-1)} className="hero-arrow" />
          <SliderArrow direction="next" label={t.common.nextImage} onClick={() => step(1)} className="hero-arrow" />
        </>
      ) : null}
    </div>
  );
}
