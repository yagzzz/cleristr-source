"use server";

import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { automationFlows } from "@/db/schema";
import { requirePermission } from "@/modules/auth/session";
import { workflow } from "@/modules/marketing/workflow";
import { isEmailDeliveryConfigured } from "@/modules/notifications/email-provider";
import { recordChange } from "../mutations";

export async function saveAutomation(_state: { message?: string }, data: FormData): Promise<{ message: string }> {
  const actor = await requirePermission("marketing.update");
  const fields = z.object({ id: z.string().max(100), name: z.string().trim().min(2).max(120),
    status: z.enum(["draft", "active", "paused"]), definition: z.string().max(140000) }).safeParse(Object.fromEntries(data));
  if (!fields.success) return { message: "Akış bilgilerini kontrol et." };
  let raw: unknown;
  try { raw = JSON.parse(fields.data.definition); } catch { return { message: "Akış okunamadı." }; }
  const parsed = workflow.safeParse(raw);
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const { id, name, status } = fields.data;
  if (status === "active" && (!isEmailDeliveryConfigured() || (process.env.CRON_SECRET?.length ?? 0) < 32)) {
    return { message: "Akışı etkinleştirmek için e-posta sağlayıcısı ve otomasyon anahtarı gerekli." };
  }
  const flowId = id || randomUUID();
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [old] = await tx.select({ status: automationFlows.status, publishedAt: automationFlows.publishedAt })
      .from(automationFlows).where(eq(automationFlows.id, flowId)).limit(1);
    if (id && !old) throw new Error("Akış bulunamadı.");
    const values = { name, status, triggerEvent: parsed.data.trigger, definitionJson: parsed.data,
      publishedAt: status === "active" ? old?.publishedAt ?? now : old?.publishedAt, updatedAt: now };
    if (old) await tx.update(automationFlows).set({ ...values, version: sql`${automationFlows.version} + 1` }).where(eq(automationFlows.id, flowId));
    else await tx.insert(automationFlows).values({ ...values, id: flowId, createdAt: now });
    await recordChange(tx, { actorId: actor.id, action: old ? "automation.updated" : "automation.created",
      entityType: "automation", entityId: flowId, summary: name, now, after: { status } });
  });
  revalidatePath("/admin/automations");
  return { message: "Akış kaydedildi." };
}
