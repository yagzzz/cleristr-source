import "server-only";
import { z } from "zod";

export const mailId = z.uuid();
export const mailFolder = z.enum(["inbox", "sent"]);
export type MailFolder = z.infer<typeof mailFolder>;

const mailSummary = z.object({
  id: mailId,
  from: z.string(),
  to: z.array(z.string()),
  subject: z.string().nullish(),
  created_at: z.string(),
  last_event: z.string().nullish(),
});

const attachmentSummary = z.object({
  id: mailId,
  filename: z.string().nullish(),
  size: z.number().int().nonnegative().nullish(),
  content_type: z.string().nullish(),
  content_id: z.string().nullish(),
});
const attachmentDetail = attachmentSummary.extend({ download_url: z.url() });

const mailDetail = mailSummary.extend({
  text: z.string().nullish(),
  html: z.string().nullish(),
  cc: z.array(z.string()).nullish(),
  reply_to: z.array(z.string()).nullish(),
  message_id: z.string().nullish(),
  headers: z.record(z.string(), z.unknown()).nullish(),
  attachments: z.array(z.object({ filename: z.string().nullish() })).nullish(),
});

export type MailSummary = z.infer<typeof mailSummary>;
export type MailDetail = z.infer<typeof mailDetail>;
export type MailAttachment = z.infer<typeof attachmentSummary>;

export function isMailboxConfigured() {
  return Boolean(process.env.RESEND_MAILBOX_API_KEY && process.env.EMAIL_SUPPORT_ADDRESS);
}

function address(value: string) {
  return (/<([^<>]+)>$/.exec(value.trim())?.[1] ?? value.trim()).toLowerCase();
}

export function isClerisAddress(value: string) {
  const email = getReplyAddress(value);
  return email.success && email.data.endsWith("@cleristr.com");
}

function belongsToCleris(folder: MailFolder, message: MailSummary) {
  const support = address(process.env.EMAIL_SUPPORT_ADDRESS || "");
  const sender = address(process.env.EMAIL_FROM || "");
  return folder === "inbox"
    ? message.to.some((recipient) => address(recipient) === support || isClerisAddress(recipient))
    : [sender, support].includes(address(message.from));
}

async function requestMailbox(path: string) {
  if (!isMailboxConfigured()) throw new Error("Mailbox is unavailable");
  const response = await fetch(`https://api.resend.com/emails${path}`, {
    headers: { authorization: `Bearer ${process.env.RESEND_MAILBOX_API_KEY}` },
    signal: AbortSignal.timeout(8000), cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Mailbox rejected the request (${response.status})`);
  return response.json();
}

export async function listMailbox(folder: MailFolder, cursor?: string, before = false) {
  const query = new URLSearchParams({ limit: "25" });
  if (cursor) query.set(before ? "before" : "after", cursor);
  const response = await requestMailbox(`${folder === "inbox" ? "/receiving" : ""}?${query}`);
  const result = z.object({ data: z.array(mailSummary), has_more: z.boolean() }).parse(response);
  return {
    messages: result.data.filter((message) => belongsToCleris(folder, message)),
    first: result.data.at(0)?.id,
    last: result.data.at(-1)?.id,
    hasMore: result.has_more,
  };
}

export async function getMailboxMessage(folder: MailFolder, id: string) {
  const response = await requestMailbox(`${folder === "inbox" ? "/receiving" : ""}/${mailId.parse(id)}`);
  if (!response) return null;
  const message = mailDetail.parse(response);
  return belongsToCleris(folder, message) ? message : null;
}

export function getReplyAddress(from: string) {
  return z.email().safeParse(address(from));
}

export function isAccountSecurityMail(message: Pick<MailDetail, "subject" | "text" | "html">) {
  const subject = message.subject?.trim() || "";
  return /^CLERIS (email verification|e-posta doğrulama|password reset|şifre yenileme)$/iu.test(subject) ||
    /\/(?:api\/auth\/verify-email|hesabim\/sifre-yenile|hesabim\/yonetici-daveti)(?:[?&#]|%3f)/iu.test(
      (message.text || "") + "\n" + (message.html || ""),
    );
}


function attachmentCollection(folder: MailFolder, id: string) {
  return `${folder === "inbox" ? "/receiving" : ""}/${mailId.parse(id)}/attachments`;
}

export async function listMailAttachments(folder: MailFolder, message: MailDetail) {
  if (!belongsToCleris(folder, message) || isAccountSecurityMail(message)) return [];
  const response = await requestMailbox(attachmentCollection(folder, message.id));
  if (!response) return [];
  return z.object({ data: z.array(attachmentSummary) }).parse(response).data;
}

export async function getMailAttachment(folder: MailFolder, id: string, attachmentId: string) {
  const message = await getMailboxMessage(folder, id);
  if (!message || isAccountSecurityMail(message)) return null;
  const response = await requestMailbox(`${attachmentCollection(folder, id)}/${mailId.parse(attachmentId)}`);
  if (!response) return null;
  const attachment = attachmentDetail.parse(response);
  const url = new URL(attachment.download_url);
  const host = folder === "inbox" ? "inbound-cdn.resend.com" : "outbound-cdn.resend.com";
  if (url.origin !== `https://${host}` || url.username || url.password) throw new Error("Unexpected attachment origin");
  return { attachment, url };
}
