"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";

export function MailImagePreview({ src, name }: { src: string; name: string }) {
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  return <span className="my-1 block max-w-xl">
    <button type="button" onClick={() => { setVisible(!visible); setFailed(false); }} aria-expanded={visible}
      className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100">
      <ImageIcon size={15} /> {visible ? "Resmi gizle" : "Resmi göster"}
    </button>
    {visible && (failed ? <span role="status" className="mt-2 block text-sm text-rose-800">Resim açılamadı. Eki indirmeyi deneyin.</span> :
      // This authenticated endpoint serves the original raster image and deliberately bypasses Next image optimization.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} onError={() => setFailed(true)} className="mt-2 max-h-[32rem] max-w-full rounded-lg object-contain" />)}
  </span>;
}
