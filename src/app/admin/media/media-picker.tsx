"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { LibraryAsset } from "@/modules/catalog/media";
import { MediaLibrary, MediaPreview } from "./media-library";

export function MediaPicker({ assets, name, label, value, imagesOnly }: {
  assets: LibraryAsset[]; name: string; label: string; value?: string | null; imagesOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<LibraryAsset | null | undefined>();
  const selected = selection === undefined ? assets.find((asset) => asset.id === value) : selection;

  return <fieldset className="min-w-0 rounded border border-black/15 p-3">
    <legend className="px-1 text-sm font-semibold">{label}</legend>
    <input type="hidden" name={name} value={selected?.id ?? ""} />
    {selected && <div className="mb-2 flex items-center gap-3">
      <div className="w-14 shrink-0"><MediaPreview asset={selected} /></div>
      <span className="break-all text-sm">{selected.title || selected.originalName}</span>
    </div>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-button" onClick={() => setOpen(true)}>{label} seç</button>
      {selected && <button type="button" className="secondary-button" onClick={() => setSelection(null)}>Seçimi kaldır</button>}
    </div>
    {open && createPortal(
      <dialog ref={(node) => { if (node && !node.open) node.showModal(); }} onClose={() => setOpen(false)}
        aria-label={label} className="m-auto max-h-[90vh] w-[min(95vw,900px)] rounded p-5 backdrop:bg-black/60">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{label}</h2>
          <button type="button" className="secondary-button" onClick={() => setOpen(false)}>Kütüphaneyi kapat</button>
        </div>
        <MediaLibrary assets={assets} imagesOnly={imagesOnly} onSelect={(asset) => { setSelection(asset); setOpen(false); }} />
      </dialog>, document.body)}
  </fieldset>;
}
