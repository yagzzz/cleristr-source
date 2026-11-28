import { z } from "zod";
import { db } from "@/db/client";
import { isClerisAddress } from "@/modules/notifications/mailbox";
import { verifyResendWebhook } from "@/modules/notifications/resend-webhook";
import { enqueueNotification, forwardRecipients } from "@/modules/notifications/store-notifications";

const eventSchema = z.object({
  type: z.literal("email.received"),
  data: z.object({ email_id: z.uuid(), to: z.array(z.string()), subject: z.string().nullish() }),
});

export async function POST(request: Request) {
  const secret = process.env.RESEND_INBOUND_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const maxBytes = 256 * 1024;
  if (Number(request.headers.get("content-length")) > maxBytes) return new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks, bytes).toString("utf8");
  if (!verifyResendWebhook(body, request.headers, secret)) return new Response(null, { status: 401 });
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const event = eventSchema.safeParse(payload);
  if (event.success && event.data.data.to.some(isClerisAddress)) {
    const { email_id, subject } = event.data.data;
    if (!subject?.includes("[CLERIS Gelen]")) await enqueueNotification(db, "inbound", email_id, forwardRecipients());
  }
  return new Response(null, { status: 204 });
}
