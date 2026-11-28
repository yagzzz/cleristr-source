import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { idColumn, timestampColumns } from "./common";

export const supportRequests = sqliteTable("support_requests", {
  id: idColumn(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status", { enum: ["new", "in_progress", "closed"] }).notNull().default("new"),
  ...timestampColumns(),
}, (table) => [index("support_requests_created_idx").on(table.createdAt)]);
