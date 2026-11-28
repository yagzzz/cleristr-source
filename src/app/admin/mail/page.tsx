import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, CircleAlert, Download, Inbox, Mail, Paperclip, Plus, Search, Send, X } from "lucide-react";
import { getAdminViewer } from "../viewer";
import {
  getMailboxMessage, isMailboxConfigured, listMailbox, listMailAttachments, mailFolder, mailId, type MailDetail, type MailFolder,
} from "@/modules/notifications/mailbox";
import { isEmailDeliveryConfigured } from "@/modules/notifications/email-provider";
import { MessageContent } from "./message-content";
import { MailForm } from "./reply-form";
import { MailImagePreview } from "./image-preview";
import { mailAttachmentPath, previewImageType } from "@/modules/notifications/mail-attachments";

const labels: Record<string, string> = {
  delivered: "Teslim edildi", sent: "Gönderildi", delivery_delayed: "Gecikiyor",
  bounced: "Geri döndü", complained: "Spam bildirimi", failed: "Başarısız",
  opened: "Açıldı", clicked: "Tıklandı", scheduled: "Planlandı", canceled: "İptal edildi",
  suppressed: "Engellendi", queued: "Sırada",
};
const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
const iconButton = "inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100";

function deliveryLabel(status?: string | null) {
  return status ? labels[status] ?? status : "Durum yok";
}

function DeliveryStatus({ status }: { status?: string | null }) {
  if (!status) return null;
  const tone = ["delivered", "opened", "clicked"].includes(status) ? "bg-emerald-50 text-emerald-800"
    : ["failed", "bounced", "complained", "suppressed"].includes(status) ? "bg-rose-50 text-rose-800"
      : "bg-zinc-100 text-zinc-700";
  return <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold ${tone}`}>{deliveryLabel(status)}</span>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : dateFormat.format(date);
}

export default async function MailPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { user } = await getAdminViewer();
  if (user.role !== "owner") redirect("/admin");
  const query = await searchParams;
  const folder = mailFolder.safeParse(query.folder).data ?? "inbox";
  const before = mailId.safeParse(query.before).data;
  const after = before ? undefined : mailId.safeParse(query.after).data;
  const cursor = before ?? after;
  const selected = mailId.safeParse(query.message).data;
  const compose = query.compose === "1" && isEmailDeliveryConfigured();
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const status = folder === "sent" && typeof query.status === "string" && Object.hasOwn(labels, query.status) ? query.status : "";
  const configured = isMailboxConfigured();

  function href(changes: Record<string, string | undefined> = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ folder, before, after, q: search, status, ...changes })) {
      if (value && !(key === "folder" && value === "inbox")) params.set(key, value);
    }
    return params.size ? `/admin/mail?${params}` : "/admin/mail";
  }

  const [listing, detail] = await Promise.allSettled([
    configured ? listMailbox(folder, cursor, Boolean(before)) : null,
    configured && selected && !compose ? getMailboxMessage(folder, selected) : null,
  ]);
  const result = listing.status === "fulfilled" ? listing.value : null;
  const message = detail.status === "fulfilled" ? detail.value : null;
  const needle = search.toLocaleLowerCase("tr");
  const rows = (result?.messages ?? []).filter((item) =>
    (!status || item.last_event === status) && (!needle || [item.subject || "", item.from, ...item.to]
      .some((value) => value.toLocaleLowerCase("tr").includes(needle))));
  const index = rows.findIndex((item) => item.id === selected);
  const previous = index > 0 ? rows[index - 1] : undefined;
  const next = index >= 0 ? rows[index + 1] : undefined;
  const back = href();
  const showReader = Boolean(selected || compose);

  return <main className="mx-auto w-full max-w-7xl px-3 py-5 text-zinc-900 sm:px-6 sm:py-8">
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 bg-zinc-50 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-zinc-900 text-white"><Mail size={19} /></span>
          <div className="min-w-0"><h1 className="text-xl font-bold tracking-tight">E-posta</h1>
            <p className="truncate text-xs text-zinc-500">{process.env.EMAIL_SUPPORT_ADDRESS || "Cleris posta kutusu"}</p></div>
        </div>
        {isEmailDeliveryConfigured() && <Link href={href({ compose: "1" })} prefetch={false}
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">
          <Plus size={17} /> Yeni ileti
        </Link>}
      </header>

      <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3 sm:px-6">
        <nav aria-label="E-posta klasörleri" className="flex items-center gap-1 rounded-xl bg-zinc-100 p-1">
          {(["inbox", "sent"] as const).map((item) => {
            const Icon = item === "inbox" ? Inbox : Send;
            return <Link key={item} href={href({ folder: item, before: undefined, after: undefined, q: undefined, status: undefined })} prefetch={false}
              aria-current={folder === item ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium ${folder === item ? "bg-white shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}>
              <Icon size={15} /> {item === "inbox" ? "Gelen kutusu" : "Gönderilenler"}
            </Link>;
          })}
        </nav>
        <form className="flex min-w-0 grow flex-wrap items-center justify-end gap-2" action="/admin/mail" method="get" role="search">
          <input type="hidden" name="folder" value={folder} />
          {before && <input type="hidden" name="before" value={before} />}
          {after && <input type="hidden" name="after" value={after} />}
          <div className="flex min-w-32 grow items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 focus-within:border-zinc-500 sm:max-w-xs">
            <Search size={16} className="shrink-0 text-zinc-500" />
            <input type="search" name="q" aria-label="Bu sayfadaki iletilerde ara" placeholder="Bu sayfada ara" defaultValue={search}
              maxLength={120} className="w-full min-w-0 bg-transparent py-2 text-sm outline-none" />
          </div>
          {folder === "sent" && <select aria-label="Teslim durumu" name="status" defaultValue={status}
            className="min-h-9 rounded-lg border border-zinc-200 bg-white px-2 text-sm text-zinc-700">
            <option value="">Tüm durumlar</option>
            {Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>}
          <button className={iconButton}>Ara</button>
          {(search || status) && <Link className={iconButton} aria-label="Filtreleri temizle" prefetch={false}
            href={href({ q: undefined, status: undefined })}><X size={16} /></Link>}
        </form>
      </div>

      <div className="min-h-[33rem] md:grid md:grid-cols-[minmax(16rem,38%)_minmax(0,1fr)]">
        <section aria-label="İleti listesi" className={`${showReader ? "hidden md:flex" : "flex"} min-w-0 flex-col border-zinc-200 md:border-r`}>
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 text-xs font-semibold text-zinc-500">
            <span>{folder === "inbox" ? "Gelen kutusu" : "Gönderilenler"}</span>
            {result && <span>{rows.length} ileti</span>}
          </div>
          {!configured && <Notice>Posta kutusu sağlayıcıya bağlı değil.</Notice>}
          {listing.status === "rejected" && <Notice>İleti listesi alınamadı. Sayfayı yenileyip tekrar deneyin.</Notice>}
          {result && rows.length === 0 && <p className="px-4 py-8 text-sm text-zinc-500">
            {search || status ? "Bu sayfada filtreye uyan ileti yok." : "Bu sayfada ileti yok."}
          </p>}
          <ul className="min-h-0 divide-y divide-zinc-100 md:max-h-[36rem] md:overflow-y-auto">
            {rows.map((item) => {
              const active = item.id === selected;
              return <li key={item.id}><Link href={href({ message: item.id })} prefetch={false} aria-current={active ? "true" : undefined}
                className={`block border-l-[3px] px-4 py-3 transition-colors ${active ? "border-zinc-800 bg-zinc-100" : "border-transparent hover:bg-zinc-50"}`}>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-zinc-600">{folder === "inbox" ? item.from : item.to.join(", ")}</span>
                  <DeliveryStatus status={item.last_event} />
                </div>
                <p className="mt-1 truncate text-sm font-semibold">{item.subject || "(Konu yok)"}</p>
                <p className="mt-1 text-xs text-zinc-500">{formatDate(item.created_at)}</p>
              </Link></li>;
            })}
          </ul>
          {result && <div className="mt-auto flex justify-between gap-2 border-t border-zinc-100 px-4 py-3">
            <span>{cursor && result.first && (!before || result.hasMore) && <Link className={iconButton} prefetch={false}
              href={href({ before: result.first, after: undefined })}><ChevronLeft size={15} /> Önceki sayfa</Link>}</span>
            <span>{result.last && (before || result.hasMore) && <Link className={iconButton} prefetch={false}
              href={href({ after: result.last, before: undefined })}>Sonraki sayfa <ChevronRight size={15} /></Link>}</span>
          </div>}
        </section>

        <section aria-label={compose ? "Yeni ileti yaz" : "İleti okuma paneli"} className={`${showReader ? "block" : "hidden md:block"} min-w-0`}>
          {showReader && <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 sm:px-6">
            <Link href={back} prefetch={false} className={iconButton}><ArrowLeft size={16} /> Listeye dön</Link>
            {!compose && <div className="flex gap-1.5">
              {previous && <Link href={href({ message: previous.id })} prefetch={false} className={iconButton} aria-label="Önceki ileti"><ChevronLeft size={16} /></Link>}
              {next && <Link href={href({ message: next.id })} prefetch={false} className={iconButton} aria-label="Sonraki ileti"><ChevronRight size={16} /></Link>}
            </div>}
          </div>}
          {compose ? <div className="grid gap-4 p-4 sm:p-6"><h2 className="text-xl font-bold">Yeni ileti</h2>
            <MailForm requestId={randomUUID()} closeHref={back} /></div>
          : message ? <MessageReader message={message} folder={folder} canReply={isEmailDeliveryConfigured()} />
          : detail.status === "rejected" ? <Notice>İleti açılırken bir sorun oluştu. Sayfayı yenileyip tekrar deneyin.</Notice>
          : selected ? <Notice>Bu ileti bulunamadı veya sağlayıcının saklama süresi doldu.</Notice>
          : <div className="grid min-h-[30rem] place-items-center p-6 text-center text-zinc-500">
            <div><span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-zinc-100"><Mail size={24} /></span>
              <p className="font-semibold text-zinc-700">Okumak için bir ileti seç</p>
              <p className="mt-1 text-sm">İçerik ve teslim durumu burada görünür.</p></div>
          </div>}
        </section>
      </div>
    </div>
  </main>;
}

function Notice({ children }: { children: string }) {
  return <p role="status" className="m-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
    <CircleAlert size={16} className="mt-0.5 shrink-0" />{children}
  </p>;
}

async function MessageReader({ message, folder, canReply }: { message: MailDetail; folder: MailFolder; canReply: boolean }) {
  const attachments = folder === "inbox" && message.attachments?.length === 0
    ? [] : await listMailAttachments(folder, message).catch(() => null);
  const inlineImages = new Map<string, { src: string; name: string }>();
  for (const item of attachments ?? []) {
    if (item.content_id && previewImageType(item.content_type)) {
      inlineImages.set(item.content_id.replace(/^<|>$/g, ""), {
        src: mailAttachmentPath(folder, message.id, item.id, true), name: item.filename || "İleti resmi",
      });
    }
  }
  return <article className="grid min-w-0 gap-5 p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="break-words text-xl font-bold tracking-tight sm:text-2xl">{message.subject || "(Konu yok)"}</h2>
      <DeliveryStatus status={message.last_event} />
    </div>
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">
      <dt className="font-semibold">Kimden</dt><dd className="break-all">{message.from}</dd>
      <dt className="font-semibold">Kime</dt><dd className="break-all">{message.to.join(", ")}</dd>
      {Boolean(message.cc?.length) && <><dt className="font-semibold">Bilgi</dt><dd className="break-all">{message.cc?.join(", ")}</dd></>}
      <dt className="font-semibold">Tarih</dt><dd>{formatDate(message.created_at)}</dd>
    </dl>
    <MessageContent message={message} images={inlineImages} />
    {attachments === null && <p role="status" className="text-sm text-zinc-500">Ekler alınamadı. Sayfayı yenileyip tekrar deneyin.</p>}
    {attachments && attachments.length > 0 && <section aria-label="İleti ekleri" className="grid gap-2 rounded-xl border border-zinc-200 p-3 text-sm">
      <h3 className="flex items-center gap-2 font-semibold"><Paperclip size={16} /> {attachments.length} ek</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {attachments.map((item) => {
          const name = item.filename || "Dosya";
          return <li key={item.id} className="grid min-w-0 gap-1 rounded-lg bg-zinc-50 px-3 py-2">
            <p className="break-all font-medium">{name}</p>
            <p className="text-xs text-zinc-500">{item.size == null ? "" : `${Math.max(1, Math.ceil(item.size / 1024))} KB`}</p>
            <div className="flex flex-wrap items-start gap-x-3">
              <a className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold underline" download
                href={mailAttachmentPath(folder, message.id, item.id)}><Download size={14} /> İndir</a>
              {previewImageType(item.content_type) && <MailImagePreview name={name} src={mailAttachmentPath(folder, message.id, item.id, true)} />}
            </div>
          </li>;
        })}
      </ul>
    </section>}
    {folder === "inbox" && canReply && <details className="rounded-xl border border-zinc-200 p-3">
      <summary className="cursor-pointer text-sm font-semibold">Yanıtla</summary>
      <div className="mt-3"><MailForm key={message.id} mailId={message.id} requestId={randomUUID()} /></div>
    </details>}
  </article>;
}
