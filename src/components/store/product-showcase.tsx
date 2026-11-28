"use client";

import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { SliderArrow } from "./slider-arrow";

type ShowcaseImage = { id: string; url: string; altText: string | null };

type ShowcaseVideo = ShowcaseImage & { title: string | null };

const INTERVAL_MS = 5000;
const GRID_MIN = 4;

// Ürün galerisi: üstte ekrana sığan ana görsel (5 sn'de bir değişir), altında Void tarzı 2 sütunlu görsel ızgarası.
// Görsel sayısı azken ızgara dolsun diye görseller tekrar eder; yeni ürün görselleri eklendikçe tekrar kendiliğinden kalkar.
export function ProductShowcase({ images, videos, productName }: { images: ShowcaseImage[]; videos: ShowcaseVideo[]; productName: string }) {
  const [active, setActive] = useState(0);
  const t = useT();
  const [lightbox, setLightbox] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const grid = images.length === 0 ? [] : Array.from({ length: Math.max(GRID_MIN, images.length) }, (_, index) => images[index % images.length]);
  const current = grid[active] ?? images[0];

  useEffect(() => {
    if (grid.length < 2 || lightbox) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % grid.length), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [grid.length, lightbox, active]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (lightbox && !dialog.open) dialog.showModal();
    if (!lightbox && dialog.open) dialog.close();
  }, [lightbox]);



  function select(index: number) {
    setActive(index);
    mainRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }

  return (
    <div className="showcase">
      {current ? <><div ref={mainRef} className="showcase-main">
        {grid.map((image, index) => (
          <Image
            key={`${image.id}-${index}`}
            src={image.url}
            alt={index === active ? image.altText || productName : ""}
            fill
            priority={index === 0}
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="showcase-image object-contain"
            data-active={index === active ? "true" : "false"}
          />
        ))}
        {grid.length > 1 ? (
          <>
            <SliderArrow direction="prev" label={t.common.prevImage} onClick={() => setActive((index) => (index - 1 + grid.length) % grid.length)} className="showcase-arrow" />
            <SliderArrow direction="next" label={t.common.nextImage} onClick={() => setActive((index) => (index + 1) % grid.length)} className="showcase-arrow" />
          </>
        ) : null}
        <button type="button" className="showcase-zoom" onClick={() => setLightbox(true)} aria-label={t.pdp.zoom}>
          <Maximize2 aria-hidden="true" />
        </button>
        {grid.length > 1 ? (
          <span className="showcase-steps" aria-hidden="true">
            {grid.map((image, index) => <span key={`${image.id}-${index}`} data-active={index === active ? "true" : "false"} />)}
          </span>
        ) : null}
      </div>

      {grid.length > 1 ? (
        <ul className="showcase-grid" aria-label={t.pdp.images}>
          {grid.map((image, index) => (
            <li key={`${image.id}-${index}`}>
              <button type="button" onClick={() => select(index)} aria-label={t.pdp.showImage(index + 1)} aria-current={index === active ? "true" : undefined} className="showcase-tile">
                <Image src={image.url} alt="" fill sizes="(max-width: 1024px) 50vw, 28vw" className="object-contain" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <dialog
        ref={dialogRef}
        className="m-auto max-h-[96vh] w-[min(96vw,1100px)] bg-transparent p-0 backdrop:bg-black/80"
        onClose={() => setLightbox(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setLightbox(false);
        }}
      >
        <div className="relative aspect-[3/4] max-h-[94vh] bg-white">
          <Image src={current.url} alt={current.altText || productName} fill sizes="96vw" className="object-contain" />
          <button type="button" onClick={() => setLightbox(false)} className="icon-button absolute right-3 top-3 bg-white text-[#111]" aria-label={t.pdp.closeZoom}>
            <X aria-hidden="true" />
          </button>
        </div>
      </dialog></> : <div className="showcase-main" aria-label={t.pdp.noImage} />}
      {videos.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
        {videos.map((video) => <figure key={video.id}>
          <video src={video.url} controls playsInline preload="metadata" aria-label={video.altText || video.title || productName}
            className="aspect-square w-full bg-black object-contain" />
          {video.title && <figcaption className="mt-1 text-sm">{video.title}</figcaption>}
        </figure>)}
      </div>}
    </div>
  );
}
