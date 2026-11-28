"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminViewer } from "../viewer";
import { getMailboxMessage, getReplyAddress, mailId } from "@/modules/notifications/mailbox";
import { sendEmail } from "@/modules/notifications/email-provider";
import { enforceRateLimit, RateLimitError } from "@/modules/auth/rate-limit";
import { mailAttachmentError } from "@/modules/notifications/mail-attachments";

type MailActionResult = { message: string; sent: boolean };
const bodySchema = z.object({ requestId: z.uuid(), text: z.string().trim().min(1).max(12000) });
const subjectSchema = z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/);

export async function sendMailboxMessage(_previous: MailActionResult, form: FormData): Promise<MailActionResult> {
  const { user } = await getAdminViewer();
  if (user.role !== "owner") redirect("/admin");
  const input = z.discriminatedUnion("mode", [
    bodySchema.extend({ mode: z.literal("reply"), id: mailId }),
    bodySchema.extend({ mode: z.literal("compose"), to: z.email(), subject: subjectSchema }),
  ]).safeParse(Object.fromEntries(form));
  if (!input.success) return { message: "Alıcıyı, konuyu ve ileti metnini kontrol edin.", sent: false };

  const uploads = form.getAll("attachments");
  const files = uploads.filter((entry): entry is File => entry instanceof File);
  if (files.length !== uploads.length) return { message: "Ek dosyaları geçersiz.", sent: false };
  const attachmentError = mailAttachmentError(files);
  if (attachmentError) return { message: attachmentError, sent: false };

  const from = process.env.EMAIL_SUPPORT_ADDRESS;
  if (!from) return { message: "Destek adresi yapılandırılmamış.", sent: false };
  const data = input.data;
  try {
    await enforceRateLimit({ action: "admin_mail_send", key: user.id, limit: 12, windowSeconds: 900 });
    const attachments = files.length ? await Promise.all(files.map(async (file) => ({
      filename: file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim().slice(0, 180) || "dosya",
      content: Buffer.from(await file.arrayBuffer()),
    }))) : undefined;
    if (data.mode === "reply") {
      const mail = await getMailboxMessage("inbox", data.id);
      const recipient = getReplyAddress(mail?.reply_to?.[0] || mail?.from || "");
      if (!mail || !recipient.success) return { message: "Yanıt adresi doğrulanamadı.", sent: false };
      const messageId = mail.message_id && /^<[^<>\s]+>$/.test(mail.message_id) ? mail.message_id : null;
      const subject = (mail.subject || "(Konu yok)").replace(/[\r\n]/g, " ").slice(0, 240);
      await sendEmail({
        from, to: recipient.data, subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`, text: data.text, attachments,
        idempotencyKey: `support/${data.requestId}`,
        headers: messageId ? { "In-Reply-To": messageId, References: messageId } : undefined,
      });
    } else {
      await sendEmail({ from, to: data.to, subject: data.subject, text: data.text, attachments, idempotencyKey: `support/${data.requestId}` });
    }
  } catch (error) {
    return { message: error instanceof RateLimitError ? "Çok fazla gönderim denemesi oldu. Biraz sonra tekrar deneyin."
      : "Gönderim doğrulanamadı. Yeniden deneyebilirsiniz.", sent: false };
  }

  revalidatePath("/admin/mail");
  return { message: "İleti e-posta sağlayıcısına gönderildi.", sent: true };
}
