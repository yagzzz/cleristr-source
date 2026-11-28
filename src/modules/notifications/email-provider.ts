import "server-only";
import nodemailer from "nodemailer";

export type EmailMessage = {
  to: string;
  from?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  attachments?: { filename: string; content: Buffer }[];
};

function configuration() {
  const from = process.env.EMAIL_FROM?.trim();
  switch (process.env.EMAIL_PROVIDER) {
    case "resend":
      return from && process.env.RESEND_API_KEY ? { provider: "resend" as const, from, key: process.env.RESEND_API_KEY } : null;
    case "smtp": {
      const host = process.env.SMTP_HOST?.trim();
      const port = Number(process.env.SMTP_PORT || 587);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASSWORD;
      return from && host && user && pass && [465, 587].includes(port)
        ? { provider: "smtp" as const, from, host, port, user, pass } : null;
    }
    default:
      return null;
  }
}

export function isEmailDeliveryConfigured() {
  return configuration() !== null;
}

export async function sendEmail(message: EmailMessage) {
  const config = configuration();
  if (!config) throw new Error("Email delivery is unavailable");
  const { to, subject, text, html, idempotencyKey, headers, attachments } = message;
  const from = message.from || config.from;
  const replyTo = message.replyTo || (message.from ? undefined : process.env.EMAIL_SUPPORT_ADDRESS || undefined);
  if (config.provider === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000), cache: "no-store",
      headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      body: JSON.stringify({
        from, to: [to], subject, text, html, headers, reply_to: replyTo,
        attachments: attachments?.map(({ filename, content }) => ({ filename, content: content.toString("base64") })),
      }),
    });
    if (!response.ok) throw new Error(`Email provider rejected delivery (${response.status})`);
    const result = await response.json() as { id?: string };
    if (!result.id) throw new Error("Email provider did not return a message ID");
    return { provider: config.provider, id: result.id };
  }
  const transport = nodemailer.createTransport({
    host: config.host, port: config.port, secure: config.port === 465, requireTLS: config.port === 587,
    auth: { user: config.user, pass: config.pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
  });
  const result = await transport.sendMail({ from, to, subject, text, html, headers, replyTo, attachments });
  if (!result.accepted.length) throw new Error("SMTP recipient rejected");
  return { provider: config.provider, id: result.messageId };
}
