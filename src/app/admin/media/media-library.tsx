"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { File, Film } from "lucide-react";
import { maxMediaBytes, type LibraryAsset } from "@/modules/catalog/media";
import { saveMediaDetails } from "./actions";

export function MediaPreview({ asset, full = false }: { asset: LibraryAsset; full?: boolean }) {
  const local = asset.url.startsWith("/media/");
  const frame = "relative grid aspect-square w-full place-items-center overflow-hidden bg-black/5";
  if (!local || asset.type === "document") return <span className={frame}><File aria-hidden="true" /></span>;
  if (asset.type === "video") return <span className={frame}>
    <video src={asset.url} preload={full ? "metadata" : "none"} controls={full} muted={!full} playsInline
      aria-label={asset.altText || asset.title || asset.originalName} className="h-full w-full object-contain" />
    {!full && <Film aria-hidden="true" className="absolute" />}
  </span>;
  // The library previews the original file, including GIF animation.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset.url} alt={full ? asset.altText ?? "" : ""} loading={full ? "eager" : "lazy"}
    className={`aspect-square w-full bg-black/5 ${full ? "object-contain" : "object-cover"}`} />;
}

function UploadForm({ onUploaded }: { onUploaded: (asset: LibraryAsset) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || pending) return;
    if (file.size < 1 || file.size > maxMediaBytes) {
      setError("Dosya 1 bayt ile 25 MB arasında olmalı.");
      return;
    }
    const form = event.currentTarget;
    const fields = new FormData(form);
    const query = new URLSearchParams({ name: file.name, title: String(fields.get("title")), altText: String(fields.get("altText")) });
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/admin/media?${query}`, { method: "POST", body: file });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || (response.status === 413 ? "Sunucu bu boyutta yüklemeye izin vermiyor." : "Dosya yüklenemedi."));
      }
      onUploaded(await response.json());
      setFile(null);
      form.reset();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Dosya yüklenemedi.");
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={upload} className="grid gap-3 rounded border border-black/15 p-4">
    <label className="grid gap-1 rounded border border-dashed border-black/30 p-4"
      onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.preventDefault();
        if (!pending) setFile(event.dataTransfer.files[0] ?? null);
      }}>
      <span className="font-semibold">Dosya seçin veya buraya sürükleyin</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" disabled={pending}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <span className="text-sm">{file?.name ?? "JPEG, PNG, WebP, GIF, MP4 · 25 MB"}</span>
    </label>
    <label>Başlık<input name="title" className="admin-input" maxLength={200} /></label>
    <label>Alternatif metin<input name="altText" className="admin-input" maxLength={240} /></label>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button type="submit" disabled={!file || pending} className="primary-button justify-self-start">
      {pending ? "Yükleniyor…" : "Dosyayı yükle"}
    </button>
  </form>;
}

export function MediaLibrary({ assets, onSelect, imagesOnly = false }: {
  assets: LibraryAsset[]; onSelect?: (asset: LibraryAsset) => void; imagesOnly?: boolean;
}) {
  const router = useRouter();
  const [uploaded, setUploaded] = useState<LibraryAsset[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(48);
  const [active, setActive] = useState<LibraryAsset | null>(null);
  const [editError, setEditError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const list = [...uploaded.filter((item) => !assets.some((asset) => asset.id === item.id)), ...assets]
    .filter((asset) => (!imagesOnly || asset.type === "image") && (!filter || asset.type === filter || (filter === "gif" && asset.mimeType === "image/gif"))
      && [asset.title, asset.originalName, asset.altText].some((value) => value?.toLocaleLowerCase("tr").includes(query.trim().toLocaleLowerCase("tr"))));

  function preview(asset: LibraryAsset) {
    setEditError("");
    setActive(asset);
    dialog.current?.showModal();
  }

  return <div className="grid gap-4">
    <details className="grid gap-3">
      <summary className="mb-3 cursor-pointer font-bold">Yeni dosya yükle</summary>
      <UploadForm onUploaded={(asset) => {
        setUploaded((items) => [asset, ...items]);
        router.refresh();
        if (onSelect && (!imagesOnly || asset.type === "image")) onSelect(asset);
        else if (!onSelect) preview(asset);
      }} />
    </details>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grow">Medya ara<input type="search" className="admin-input" value={query}
        onChange={(event) => { setQuery(event.target.value); setLimit(48); }} /></label>
      <label>Dosya türü<select className="admin-input" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(48); }}>
        <option value="">Tümü</option><option value="image">Görsel</option><option value="gif">GIF</option>
        {!imagesOnly && <><option value="video">Video</option><option value="document">Belge</option></>}
      </select></label>
    </div>
    <p className="text-sm text-muted">{list.length} dosya</p>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3">
      {list.slice(0, limit).map((asset) => <button key={asset.id} type="button" onClick={() => preview(asset)}
        className="min-w-0 overflow-hidden rounded border border-black/15 text-left hover:border-black focus-visible:outline">
        <MediaPreview asset={asset} />
        <span className="block truncate px-2 py-1 text-sm" title={asset.title || asset.originalName}>{asset.title || asset.originalName}</span>
      </button>)}
    </div>
    {list.length > limit && <button type="button" className="secondary-button justify-self-start" onClick={() => setLimit(limit + 48)}>Daha fazla göster</button>}
    <dialog ref={dialog} aria-label="Medya ayrıntıları" className="m-auto max-h-[90vh] w-[min(94vw,760px)] rounded p-5 backdrop:bg-black/60"
      onClose={() => setActive(null)}>
      {active && <div className="grid gap-4 sm:grid-cols-2">
        <MediaPreview asset={active} full />
        <div className="min-w-0">
          <button type="button" className="secondary-button mb-3" onClick={() => dialog.current?.close()}>Kapat</button>
          <p className="break-all font-bold">{active.originalName}</p>
          <p className="mb-3 text-sm text-muted">{active.mimeType} · {Math.ceil(active.sizeBytes / 1024)} KB
            {active.width && active.height ? ` · ${active.width} × ${active.height}` : ""}</p>
          {onSelect ? <>
            <p className="mb-3">{active.title}</p><p className="mb-3 text-sm">{active.altText}</p>
            <button type="button" className="primary-button" onClick={() => { dialog.current?.close(); onSelect(active); }}>Bu dosyayı seç</button>
          </> : <form key={active.id} action={async (form) => {
            try { await saveMediaDetails(form); dialog.current?.close(); router.refresh(); }
            catch { setEditError("Medya bilgileri kaydedilemedi."); }
          }} className="grid gap-3">
            <input type="hidden" name="id" value={active.id} />
            <label>Başlık<input name="title" className="admin-input" maxLength={200} defaultValue={active.title ?? ""} /></label>
            <label>Alternatif metin<input name="altText" className="admin-input" maxLength={240} defaultValue={active.altText ?? ""} /></label>
            {editError && <p role="alert">{editError}</p>}
            <button className="primary-button justify-self-start">Bilgileri kaydet</button>
          </form>}
        </div>
      </div>}
    </dialog>
  </div>;
}
