import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Permission } from "@/modules/auth/permissions";
import { sessions, users } from "./identity";

export const adminPasskeys = sqliteTable("admin_passkeys", {
  id: text("id").primaryKey().notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [index("admin_passkeys_user_idx").on(table.userId)]);

export const adminPasskeyChallenges = sqliteTable("admin_passkey_challenges", {
  sessionId: text("session_id").primaryKey().references(() => sessions.id, { onDelete: "cascade" }),
  challenge: text("challenge").notNull(),
  purpose: text("purpose", { enum: ["register", "authenticate"] }).notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const adminMfaSessions = sqliteTable("admin_mfa_sessions", {
  sessionId: text("session_id").primaryKey().references(() => sessions.id, { onDelete: "cascade" }),
  verifiedAt: text("verified_at").notNull(),
});

export const adminTotpState = sqliteTable("admin_totp_state", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  lastEpoch: integer("last_epoch").notNull(),
});

export const adminRoles = sqliteTable("admin_roles", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  permissions: text("permissions_json", { mode: "json" }).$type<Permission[]>().notNull(),
  createdAt: text("created_at").notNull(),
});

export const adminRoleAssignments = sqliteTable("admin_role_assignments", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  roleId: text("role_id").notNull().references(() => adminRoles.id, { onDelete: "cascade" }),
});

export const adminPermissionOverrides = sqliteTable("admin_permission_overrides", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permission: text("permission").$type<Permission>().notNull(),
  effect: text("effect", { enum: ["allow", "deny"] }).notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.permission] })]);

export const eventOutbox = sqliteTable("event_outbox", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  schemaVersion: integer("schema_version").notNull().default(1),
  aggregateId: text("aggregate_id").notNull(),
  occurredAt: text("occurred_at").notNull(),
  payload: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  dispatchedAt: text("dispatched_at"),
}, (table) => [index("event_outbox_pending_idx").on(table.dispatchedAt, table.occurredAt, table.id)]);
