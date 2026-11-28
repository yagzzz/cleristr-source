"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";

// Ekrana girince sessiz ve döngüde oynar, çıkınca durur. Kullanıcıya yalnızca ses aç/kapat verilir; oynatma kontrolü yoktur.
export function DropVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const t = useT();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.4 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    if (!video.muted) video.play().catch(() => {});
  }

  return (
    <div className="drop-media">
      <video ref={videoRef} src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={label} className="h-full w-full object-cover" />
      <button type="button" className="drop-sound" onClick={toggleSound} aria-label={muted ? t.common.soundOn : t.common.soundOff} aria-pressed={!muted}>
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
    </div>
  );
}
