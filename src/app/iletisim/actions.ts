"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db/client";
import { supportRequests } from "@/db/schema";
import { enforceRateLimit, RateLimitError } from "@/modules/auth/rate-limit";
import { enqueueNotification, forwardRecipients } from "@/modules/notifications/store-notifications";

const requestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(254).trim().toLowerCase(),
  subject: z.string().trim().min(3).max(120).regex(/^[^\r\n]+$/),
  message: z.string().trim().min(10).max(4000),
});

export type ContactState = { result?: "ok" | "invalid" | "limited" | "failed" };

export async function submitSupportRequest(_state: ContactState, form: FormData): Promise<ContactState> {
  if (form.get("website")) return { result: "ok" };
  const parsed = requestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { result: "invalid" };

  const incoming = await headers();
  const ip = incoming.get("x-real-ip") || incoming.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  try {
    await enforceRateLimit({ action: "support_ip", key: hash(ip), limit: 6, windowSeconds: 3600 });
    await enforceRateLimit({ action: "support_email", key: hash(parsed.data.email), limit: 3, windowSeconds: 3600 });
    const id = randomUUID();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.insert(supportRequests).values({ id, ...parsed.data, createdAt: now, updatedAt: now });
      await enqueueNotification(tx, "support", id, forwardRecipients());
    });
    return { result: "ok" };
  } catch (error) {
    if (error instanceof RateLimitError) return { result: "limited" };
    console.error("Support request could not be saved");
    return { result: "failed" };
  }
}
