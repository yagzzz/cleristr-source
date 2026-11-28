import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { unsubscribeUser } from "@/modules/marketing/unsubscribe";

function getUser(request: Request) {
  const secret = process.env.CRON_SECRET;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return secret && secret.length >= 32 ? unsubscribeUser(token, secret) : null;
}

export async function GET(request: Request) {
  if (!getUser(request)) return new Response("Bağlantı geçersiz.", { status: 400 });
  return new Response('<!doctype html><html lang="tr"><meta charset="utf-8"><title>CLERIS e-posta tercihleri</title><main><h1>E-posta aboneliği</h1><form method="post"><button>Abonelikten çık</button></form></main></html>', {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function POST(request: Request) {
  const userId = getUser(request);
  if (!userId) return new Response("Bağlantı geçersiz.", { status: 400 });
  await db.update(users).set({ marketingEmailOptIn: false, updatedAt: new Date().toISOString() }).where(eq(users.id, userId));
  return new Response("E-posta aboneliğin kapatıldı.", { headers: { "Cache-Control": "no-store" } });
}
