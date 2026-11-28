import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { adminPermissionOverrides, adminRoleAssignments, adminRoles } from "@/db/schema";
import { resolvePermissions } from "./permissions";

export async function getAdminPermissions(user: { id: string; role: string }) {
  if (user.role === "owner") return resolvePermissions(user.role, [], []);
  const [assignments, overrides] = await Promise.all([
    db.select({ permissions: adminRoles.permissions }).from(adminRoleAssignments)
      .innerJoin(adminRoles, eq(adminRoles.id, adminRoleAssignments.roleId))
      .where(eq(adminRoleAssignments.userId, user.id)).limit(1),
    db.select({ permission: adminPermissionOverrides.permission, effect: adminPermissionOverrides.effect })
      .from(adminPermissionOverrides).where(eq(adminPermissionOverrides.userId, user.id)),
  ]);
  return resolvePermissions(user.role, assignments[0]?.permissions ?? [], overrides);
}
