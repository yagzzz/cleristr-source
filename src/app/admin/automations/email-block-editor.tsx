"use client";

import { useRef } from "react";
import type { EmailBlock } from "@/modules/marketing/workflow";

export function EmailBlockEditor({ blocks, onChange }: { blocks: EmailBlock[]; onChange: (blocks: EmailBlock[]) => void }) {
  const dragIndex = useRef<number | null>(null);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= blocks.length) return;
    const reordered = [...blocks];
    const [block] = reordered.splice(from, 1);
    reordered.splice(to, 0, block);
    onChange(reordered);
  }

  return <div className="grid gap-3 rounded border border-black/15 bg-black/[.02] p-3">
    <p className="font-bold">E-posta tasarımı</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-button" disabled={blocks.length >= 8}
        onClick={() => onChange([...blocks, { type: "heading", text: "" }])}>Başlık bloğu ekle</button>
      <button type="button" className="secondary-button" disabled={blocks.length >= 8}
        onClick={() => onChange([...blocks, { type: "text", text: "" }])}>Metin bloğu ekle</button>
      <button type="button" className="secondary-button" disabled={blocks.length >= 8}
        onClick={() => onChange([...blocks, { type: "button", text: "", href: "https://cleristr.com/magaza" }])}>Bağlantı düğmesi ekle</button>
    </div>
    {blocks.map((block, index) => {
      const update = (value: EmailBlock) => onChange(blocks.map((item, position) => position === index ? value : item));
      return <div key={index} className="grid gap-2 rounded border border-black/15 bg-white p-3"
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          if (dragIndex.current !== null) move(dragIndex.current, index);
          dragIndex.current = null;
        }}>
        <div className="flex flex-wrap gap-3 text-sm">
          <span draggable onDragStart={(event) => { dragIndex.current = index; event.dataTransfer.setData("text/plain", String(index)); }}
            onDragEnd={() => { dragIndex.current = null; }} className="cursor-grab font-bold">Blok {index + 1}</span>
          <button type="button" disabled={index === 0} onClick={() => move(index, index - 1)}>Yukarı</button>
          <button type="button" disabled={index === blocks.length - 1} onClick={() => move(index, index + 1)}>Aşağı</button>
          <button type="button" onClick={() => onChange(blocks.filter((_, position) => position !== index))}>Kaldır</button>
        </div>
        <label>{block.type === "heading" ? "Başlık" : block.type === "button" ? "Düğme yazısı" : "Blok metni"}
          {block.type === "text" ? <textarea className="admin-input min-h-20" maxLength={1200} value={block.text}
            onChange={(event) => update({ ...block, text: event.target.value })} />
            : <input className="admin-input" maxLength={160} value={block.text}
              onChange={(event) => update({ ...block, text: event.target.value })} />}
        </label>
        {block.type === "button" && <label>HTTPS bağlantısı<input type="url" className="admin-input" maxLength={500} value={block.href}
          onChange={(event) => update({ ...block, href: event.target.value })} /></label>}
      </div>;
    })}
  </div>;
}
