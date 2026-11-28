"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Paperclip, Send, X } from "lucide-react";
import { mailAttachmentError, mailAttachmentLimit } from "@/modules/notifications/mail-attachments";
import { sendMailboxMessage } from "./actions";

const field = "mt-1 block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-700";

export function MailForm({ mailId, requestId, closeHref }: { mailId?: string; requestId: string; closeHref?: string }) {
  const [result, action, pending] = useActionState(sendMailboxMessage, { message: "", sent: false });
  const [text, setText] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");

  if (result.sent) return <div className="grid gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
    <p role="status">{result.message}</p>
    <Link href="/admin/mail?folder=sent" className="w-fit font-semibold underline">Gönderilenleri aç</Link>
  </div>;

  return <form action={(data) => {
    for (const file of files) data.append("attachments", file);
    action(data);
  }} className="grid gap-3">
    <input type="hidden" name="mode" value={mailId ? "reply" : "compose"} />
    {mailId && <input type="hidden" name="id" value={mailId} />}
    <input type="hidden" name="requestId" value={requestId} />
    {!mailId && <>
      <label className="text-sm font-medium">Alıcı<input name="to" className={field} type="email" autoComplete="email"
        value={to} onChange={(event) => setTo(event.target.value)} maxLength={254} required /></label>
      <label className="text-sm font-medium">Konu<input name="subject" className={field} value={subject}
        onChange={(event) => setSubject(event.target.value)} maxLength={200} required /></label>
    </>}
    <label className="text-sm font-medium">{mailId ? "Yanıt" : "İleti"}<textarea name="text" className={`${field} ${mailId ? "min-h-24" : "min-h-48"}`}
      value={text} onChange={(event) => setText(event.target.value)} required maxLength={12000} /></label>
    <div className="grid gap-2 rounded-xl border border-zinc-200 p-3">
      <label className="flex flex-wrap items-center gap-2 text-sm font-medium"><Paperclip size={16} />
        Dosya ekle<input type="file" multiple disabled={pending} className="max-w-full text-xs"
          onChange={(event) => {
            const next = [...files, ...Array.from(event.currentTarget.files || [])];
            const error = mailAttachmentError(next);
            setFileError(error);
            if (!error) setFiles(next);
            event.currentTarget.value = "";
          }} />
      </label>
      <p className="text-xs text-zinc-500">{mailAttachmentLimit}</p>
      {files.length > 0 && <ul className="flex flex-wrap gap-2">
        {files.map((file, index) => <li key={`${file.name}-${index}`} className="flex min-w-0 max-w-full items-center gap-2 rounded-lg bg-zinc-100 px-2 py-1 text-xs">
          <span className="truncate">{file.name}</span>
          <button type="button" aria-label={`${file.name} ekini kaldır`} disabled={pending} className="shrink-0 rounded p-1 hover:bg-zinc-200"
            onClick={() => { setFiles(files.filter((_, i) => i !== index)); setFileError(""); }}><X size={14} /></button>
        </li>)}
      </ul>}
      {fileError && <p role="alert" className="text-sm text-rose-700">{fileError}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <button className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
        disabled={pending}><Send size={16} /> {pending ? "Gönderiliyor…" : mailId ? "Yanıtı gönder" : "Gönder"}</button>
      {closeHref && <Link className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100" href={closeHref}>Vazgeç</Link>}
    </div>
    {result.message && <p role="alert" className="text-sm text-rose-700">{result.message}</p>}
  </form>;
}
