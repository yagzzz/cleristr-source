"use server";

import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { accountTokens, adminAuditLogs, adminPermissionOverrides, adminRoleAssignments, adminRoles, eventOutbox, users } from "@/db/schema";
import { allPermissions } from "@/modules/auth/permissions";
import { createSessionToken, hashSessionToken } from "@/modules/auth/crypto";
import { requirePermission } from "@/modules/auth/session";

const permissionSchema = z.enum(allPermissions);

async function requireOwner() {
  const actor = await requirePermission("admin.access");
  if (actor.role !== "owner") throw new Error("FORBIDDEN");
  return actor;
}

async function saveAccessChange(
  action: string,
  apply: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], now: string) => Promise<{
    id: string;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
  }>,
) {
  const actor = await requireOwner();
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const change = await apply(tx, now);
    await tx.insert(adminAuditLogs).values({
      id: randomUUID(), actorUserId: actor.id, action, entityType: "access",
      entityId: change.id, summary: action, beforeJson: change.before, afterJson: change.after, createdAt: now,
    });
    await tx.insert(eventOutbox).values({
      id: randomUUID(), type: action, aggregateId: change.id, occurredAt: now, payload: {},
    });
  });
  revalidatePath("/admin", "layout");
}

export async function saveRole(formData: FormData) {
  const submittedId = formData.get("id");
  const id = submittedId ? z.uuid().parse(submittedId) : randomUUID();
  const name = z.string().trim().min(2).max(80).parse(formData.get("name"));
  const permissions = [...new Set(z.array(permissionSchema).max(allPermissions.length).parse(formData.getAll("permission")))];
  await saveAccessChange("admin.role.updated", async (tx, now) => {
    const [previous] = await tx.select().from(adminRoles).where(eq(adminRoles.id, id)).limit(1);
    if (submittedId && !previous) throw new Error("Rol bulunamadı.");
    if (previous) await tx.update(adminRoles).set({ name, permissions }).where(eq(adminRoles.id, id));
    else await tx.insert(adminRoles).values({ id, name, permissions, createdAt: now });
    return { id, before: previous ? { name: previous.name, permissions: previous.permissions } : null, after: { name, permissions } };
  });
}

export async function assignRole(formData: FormData) {
  const email = z.email().max(254).parse(String(formData.get("email") ?? "").trim().toLowerCase());
  const submittedRole = formData.get("roleId");
  const roleId = submittedRole ? z.uuid().parse(submittedRole) : null;
  await saveAccessChange("admin.role.assigned", async (tx) => {
    const [target] = await tx.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, email)).limit(1);
    if (!target || target.role === "owner") throw new Error("Hesap seçilemedi.");
    const [previous] = await tx.select().from(adminRoleAssignments).where(eq(adminRoleAssignments.userId, target.id)).limit(1);
    if (roleId) {
      const [role] = await tx.select({ id: adminRoles.id }).from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);
      if (!role) throw new Error("Rol bulunamadı.");
      await tx.insert(adminRoleAssignments).values({ userId: target.id, roleId })
        .onConflictDoUpdate({ target: adminRoleAssignments.userId, set: { roleId } });
    } else await tx.delete(adminRoleAssignments).where(eq(adminRoleAssignments.userId, target.id));
    return { id: target.id, before: { roleId: previous?.roleId ?? null }, after: { roleId } };
  });
}

export async function setPermissionOverride(formData: FormData) {
  const email = z.email().max(254).parse(String(formData.get("email") ?? "").trim().toLowerCase());
  const permission = permissionSchema.parse(formData.get("permission"));
  const effect = z.enum(["allow", "deny", "inherit"]).parse(formData.get("effect"));
  await saveAccessChange("admin.permission.updated", async (tx) => {
    const [target] = await tx.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, email)).limit(1);
    if (!target || target.role === "owner") throw new Error("Hesap seçilemedi.");
    const filter = and(eq(adminPermissionOverrides.userId, target.id), eq(adminPermissionOverrides.permission, permission));
    const [previous] = await tx.select().from(adminPermissionOverrides).where(filter).limit(1);
    if (effect === "inherit") await tx.delete(adminPermissionOverrides).where(filter);
    else await tx.insert(adminPermissionOverrides).values({ userId: target.id, permission, effect })
      .onConflictDoUpdate({ target: [adminPermissionOverrides.userId, adminPermissionOverrides.permission], set: { effect } });
    return { id: target.id, before: { permission, effect: previous?.effect ?? "inherit" }, after: { permission, effect } };
  });
}

export async function createAdminInvite(
  _previous: { link?: string; error?: string },
  formData: FormData,
): Promise<{ link?: string; error?: string }> {
  await requireOwner();
  const input = z.object({ email: z.email().max(254), roleId: z.uuid() }).safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(), roleId: formData.get("roleId"),
  });
  if (!input.success) return { error: "Geçerli e-posta ve rol seç." };
  const { email, roleId } = input.data;
  const token = createSessionToken();
  const origin = new URL(process.env.APP_URL ?? "http://localhost:3000");
  const [existing] = await db.select({ status: users.status }).from(users).where(eq(users.email, email)).limit(1);
  if (existing && existing.status !== "invited") return { error: "Hesap zaten var. Yetkiyi rol atama bölümünden ver." };
  await saveAccessChange("admin.invite.created", async (tx, now) => {
    const [role] = await tx.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);
    if (!role?.permissions.includes("admin.access")) throw new Error("Rolün yönetim erişimi olmalı.");
    const [account] = await tx.select().from(users).where(eq(users.email, email)).limit(1);
    if (account && account.status !== "invited") throw new Error("Hesap zaten var.");
    const id = account?.id ?? randomUUID();
    if (!account) await tx.insert(users).values({ id, email, passwordHash: "invited", status: "invited", createdAt: now, updatedAt: now });
    await tx.insert(adminRoleAssignments).values({ userId: id, roleId })
      .onConflictDoUpdate({ target: adminRoleAssignments.userId, set: { roleId } });
    await tx.update(accountTokens).set({ consumedAt: now }).where(and(
      eq(accountTokens.userId, id), eq(accountTokens.type, "admin_invite"), isNull(accountTokens.consumedAt),
    ));
    await tx.insert(accountTokens).values({
      id: randomUUID(), userId: id, type: "admin_invite", tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(), createdAt: now,
    });
    return { id, before: null, after: { roleId } };
  });
  const url = new URL("/hesabim/yonetici-daveti", origin);
  url.hash = token;
  return { link: url.href };
}
