"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { supportRequests } from "@/db/schema";
import { getAdminViewer } from "../viewer";

export async function updateSupportStatus(form: FormData) {
  const { user } = await getAdminViewer();
  if (user.role !== "owner") redirect("/admin");
  const id = z.uuid().parse(form.get("id"));
  const status = z.enum(["new", "in_progress", "closed"]).parse(form.get("status"));
  await db.update(supportRequests).set({ status, updatedAt: new Date().toISOString() }).where(eq(supportRequests.id, id));
  revalidatePath("/admin/support");
}
