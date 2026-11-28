export type UserRole =
  | "customer"
  | "owner"
  | "admin"
  | "order_manager"
  | "content_manager"
  | "marketing";

export type Permission =
  | "admin.access"
  | "products.read"
  | "products.update"
  | "orders.read"
  | "orders.update"
  | "customers.read"
  | "customers.export"
  | "payments.refund"
  | "shipping.update"
  | "support.update"
  | "content.update"
  | "marketing.update"
  | "analytics.read"
  | "settings.update"
  | "audit.read";

export const allPermissions: readonly Permission[] = [
  "admin.access",
  "products.read",
  "products.update",
  "orders.read",
  "orders.update",
  "customers.read",
  "customers.export",
  "payments.refund",
  "shipping.update",
  "support.update",
  "content.update",
  "marketing.update",
  "analytics.read",
  "settings.update",
  "audit.read",
];

const rolePermissions: Record<UserRole, ReadonlySet<Permission>> = {
  customer: new Set(),
  owner: new Set(allPermissions),
  admin: new Set(allPermissions),
  order_manager: new Set([
    "admin.access",
    "products.read",
    "orders.read",
    "orders.update",
    "customers.read",
    "shipping.update",
    "support.update",
    "analytics.read",
  ]),
  content_manager: new Set(["admin.access", "products.read", "products.update", "content.update"]),
  marketing: new Set([
    "admin.access",
    "products.read",
    "customers.read",
    "content.update",
    "marketing.update",
    "analytics.read",
  ]),
};

export function can(role: string, permission: Permission) {
  return Object.hasOwn(rolePermissions, role) && rolePermissions[role as UserRole].has(permission);
}

export function resolvePermissions(
  role: string,
  additional: readonly Permission[],
  overrides: readonly { permission: Permission; effect: "allow" | "deny" }[],
) {
  if (role === "owner") return new Set(allPermissions);
  const permissions = new Set(allPermissions.filter((permission) => can(role, permission) || additional.includes(permission)));
  for (const { permission, effect } of overrides) {
    if (effect === "deny") permissions.delete(permission);
    else if (allPermissions.includes(permission)) permissions.add(permission);
  }
  return permissions;
}
