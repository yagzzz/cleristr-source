import { getAdminViewer } from "../../viewer";
import { getMailAttachment, mailFolder, mailId } from "@/modules/notifications/mailbox";
import { previewImageType } from "@/modules/notifications/mail-attachments";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

export async function GET(request: Request) {
  const { user } = await getAdminViewer();
  const query = new URL(request.url).searchParams;
  const folder = mailFolder.safeParse(query.get("folder"));
  const messageId = mailId.safeParse(query.get("message"));
  const attachmentId = mailId.safeParse(query.get("file"));
  if (user.role !== "owner" || !folder.success || !messageId.success || !attachmentId.success) {
    return new Response("Ek bulunamadı.", { status: 404, headers: privateHeaders });
  }

  try {
    const entry = await getMailAttachment(folder.data, messageId.data, attachmentId.data);
    if (!entry) return new Response("Ek bulunamadı.", { status: 404, headers: privateHeaders });
    const preview = query.get("preview") === "1";
    const mimeType = preview ? previewImageType(entry.attachment.content_type) : "application/octet-stream";
    if (!mimeType) return new Response("Bu dosya önizlenemiyor.", { status: 415, headers: privateHeaders });

    const upstream = await fetch(entry.url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25_000) });
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      return new Response("Dosya şu anda alınamadı.", { status: 502, headers: privateHeaders });
    }

    const filename = Buffer.from((entry.attachment.filename || "dosya").replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 180)).toString("utf8");
    const encoded = encodeURIComponent(filename).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
    return new Response(upstream.body, {
      headers: {
        ...privateHeaders,
        "Content-Type": mimeType,
        "Content-Disposition": `${preview ? "inline" : "attachment"}; filename*=UTF-8''${encoded}`,
      },
    });
  } catch {
    return new Response("Dosya şu anda alınamadı.", { status: 502, headers: privateHeaders });
  }
}
