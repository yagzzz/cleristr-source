import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { defaultTreeAdapter as tree, parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { db } from "@/db/client";
import { backgroundJobs, supportRequests, users } from "@/db/schema";
import { isEmailDeliveryConfigured, sendEmail } from "./email-provider";
import { getMailboxMessage, getReplyAddress, isAccountSecurityMail, listMailAttachments, getMailAttachment } from "./mailbox";

const kinds = ["support", "registration", "inbound"] as const;
type Kind = (typeof kinds)[number];
const types = kinds.map((kind) => `store_mail_${kind}`);
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
const maxAttachmentBytes = 10 * 1024 * 1024;

export function forwardRecipients() {
  return [...new Set((process.env.STORE_FORWARD_TO || "").toLowerCase().split(",")
    .map((address) => address.trim()).filter((address) => z.email().safeParse(address).success && !address.endsWith("@cleristr.com")))].slice(0, 10);
}

export function infoRecipients() {
  const info = z.email().safeParse(process.env.EMAIL_INFO_ADDRESS?.trim());
  return info.success ? [info.data] : [];
}

export async function enqueueNotification(writer: Transaction | typeof db, kind: Kind, sourceId: string, recipients: string[]) {
  const now = new Date().toISOString();
  if (!recipients.length) return;
  await writer.insert(backgroundJobs).values(recipients.map((to) => {
    const idempotencyKey = `store-mail/${kind}/${sourceId}/${createHash("sha256").update(to).digest("hex").slice(0, 24)}`;
    return { id: randomUUID(), type: `store_mail_${kind}`, payloadJson: { sourceId, to }, idempotencyKey, runAt: now, createdAt: now, updatedAt: now, maxAttempts: 12 };
  })).onConflictDoNothing({ target: backgroundJobs.idempotencyKey });
}

async function forwardAttachments(email: NonNullable<Awaited<ReturnType<typeof getMailboxMessage>>>) {
  const attachments: { filename: string; content: Buffer }[] = [];
  const omitted: string[] = [];
  let bytes = 0;
  for (const item of await listMailAttachments("inbox", email)) {
    const filename = (item.filename || "ek").replace(/[\r\n/\\]/g, "_").slice(0, 180);
    if (item.size == null || item.size > maxAttachmentBytes - bytes || attachments.length >= 10) {
      omitted.push(filename);
      continue;
    }
    const download = await getMailAttachment("inbox", email.id, item.id);
    if (!download) throw new Error("Inbound attachment unavailable");
    const response = await fetch(download.url, { signal: AbortSignal.timeout(10_000), redirect: "error", cache: "no-store" });
    if (!response.ok || !response.body) throw new Error("Inbound attachment download failed");
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        size += result.value.byteLength;
        if (size > maxAttachmentBytes - bytes) {
          await reader.cancel();
          break;
        }
        chunks.push(Buffer.from(result.value));
      }
    } finally {
      reader.releaseLock();
    }
    if (size > maxAttachmentBytes - bytes) {
      omitted.push(filename);
      continue;
    }
    attachments.push({ filename, content: Buffer.concat(chunks, size) });
    bytes += size;
  }
  return { attachments, omitted };
}

function plainText(html: string) {
  type Node = DefaultTreeAdapterTypes.ChildNode;
  const read = (node: Node): string => {
    if (tree.isTextNode(node)) return tree.getTextNodeContent(node);
    if (!tree.isElementNode(node) || ["head", "script", "style", "template", "img"].includes(node.tagName)) return "";
    const separator = ["p", "br", "div", "li", "tr", "blockquote", "h1", "h2", "h3"].includes(node.tagName) ? "\n" : "";
    return separator + tree.getChildNodes(node).map(read).join("") + separator;
  };
  return tree.getChildNodes(parseFragment(html.slice(0, 200_000))).map(read).join("").replace(/\n{3,}/g, "\n\n").trim();
}

const notificationPayload = z.object({ sourceId: z.uuid(), to: z.email() });
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").slice(0, 160);

async function deliver(job: typeof backgroundJobs.$inferSelect) {
  const { sourceId, to } = notificationPayload.parse(job.payloadJson);
  const idempotencyKey = job.idempotencyKey || job.id;
  if (job.type === "store_mail_support") {
    const [ticket] = await db.select().from(supportRequests).where(eq(supportRequests.id, sourceId)).limit(1);
    if (!ticket) return;
    await sendEmail({ to, idempotencyKey, replyTo: ticket.email, subject: `[CLERIS Destek] ${oneLine(ticket.subject)}`,
      text: `Ad soyad: ${ticket.name}\nE-posta: ${ticket.email}\nTalep: ${ticket.id}\n\n${ticket.message}` });
    return;
  }
  if (job.type === "store_mail_registration") {
    const [user] = await db.select({ firstName: users.firstName, lastName: users.lastName, email: users.email })
      .from(users).where(eq(users.id, sourceId)).limit(1);
    if (!user) return;
    await sendEmail({ to, idempotencyKey, subject: "CLERIS • Yeni kullanıcı kaydı",
      text: `Ad soyad: ${[user.firstName, user.lastName].filter(Boolean).join(" ")}\nE-posta: ${user.email}\nHesap: ${sourceId}` });
    return;
  }
  const message = await getMailboxMessage("inbox", sourceId);
  if (!message) throw new Error("Inbound message unavailable");
  const mailHeaders = Object.fromEntries(Object.entries(message.headers || {}).map(([name, value]) => [name.toLowerCase(), value]));
  if (isAccountSecurityMail(message) || mailHeaders["x-cleris-forward"] === "1") return;
  const reply = getReplyAddress(message.reply_to?.[0] || message.from);
  const { attachments, omitted } = await forwardAttachments(message);
  const text = `Kimden: ${message.from}\nKime: ${message.to.join(", ")}\nTarih: ${message.created_at}\n\n`;
  const note = omitted.length ? `\n\nBu ekler boyut sınırı nedeniyle CLERIS posta panelinde görülebilir: ${omitted.join(", ")}` : "";
  await sendEmail({
    to, idempotencyKey, replyTo: reply.success ? reply.data : undefined,
    subject: `[CLERIS Gelen] ${oneLine(message.subject || "(Konu yok)")}`,
    text: text + (message.text || plainText(message.html || "")) + note,
    headers: { "X-Cleris-Forward": "1", "Auto-Submitted": "auto-generated" },
    attachments,
  });
}

export async function runStoreNotifications() {
  if (!isEmailDeliveryConfigured()) return;
  const time = new Date();
  const now = time.toISOString();
  const stale = new Date(time.getTime() - 10 * 60_000).toISOString();
  const due = or(and(eq(backgroundJobs.status, "pending"), lte(backgroundJobs.runAt, now)),
    and(eq(backgroundJobs.status, "running"), or(lte(backgroundJobs.lockedAt, stale), isNull(backgroundJobs.lockedAt))));
  const rows = await db.select({ id: backgroundJobs.id }).from(backgroundJobs)
    .where(and(inArray(backgroundJobs.type, types), due)).orderBy(backgroundJobs.runAt).limit(2);
  for (const { id } of rows) {
    const lock = randomUUID();
    const [job] = await db.update(backgroundJobs).set({
      status: "running", lockedAt: now, lockedBy: lock, attempts: sql`${backgroundJobs.attempts} + 1`, updatedAt: now,
    }).where(and(eq(backgroundJobs.id, id), due)).returning();
    if (!job) continue;
    const owned = and(eq(backgroundJobs.id, id), eq(backgroundJobs.lockedBy, lock));
    try {
      await deliver(job);
      const finished = new Date().toISOString();
      await db.update(backgroundJobs).set({ status: "completed", completedAt: finished, updatedAt: finished, lockedAt: null, lockedBy: null, lastError: null }).where(owned);
    } catch (error) {
      const providerStatus = error instanceof Error ? /\((\d{3})\)$/.exec(error.message)?.[1] : undefined;
      const delay = Math.min(360, 2 ** job.attempts) * 60_000;
      await db.update(backgroundJobs).set({
        status: job.attempts >= job.maxAttempts ? "failed" : "pending",
        lastError: providerStatus ? `Provider HTTP ${providerStatus}` : "Mail delivery failed",
        runAt: new Date(Date.now() + delay).toISOString(), updatedAt: new Date().toISOString(), lockedAt: null, lockedBy: null,
      }).where(owned);
    }
  }
}
