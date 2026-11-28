import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/db/client";
import { adminAuditLogs, eventOutbox } from "@/db/schema";

export type AdminTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function recordChange(tx: AdminTransaction, input: {
  actorId: string; action: string; entityType: string; entityId: string;
  summary: string; now: string; before?: Record<string, unknown>; after?: Record<string, unknown>;
}) {
  await tx.insert(adminAuditLogs).values({
    id: randomUUID(), actorUserId: input.actorId, action: input.action, entityType: input.entityType,
    entityId: input.entityId, summary: input.summary, createdAt: input.now,
    beforeJson: input.before ?? null, afterJson: input.after ?? null,
  });
  await tx.insert(eventOutbox).values({
    id: randomUUID(), type: input.action, aggregateId: input.entityId, occurredAt: input.now, payload: { entityType: input.entityType },
  });
}
