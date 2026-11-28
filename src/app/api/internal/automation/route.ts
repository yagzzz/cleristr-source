import { timingSafeEqual } from "node:crypto";
import { runStoreNotifications } from "@/modules/notifications/store-notifications";
import { runAutomationTick } from "@/modules/marketing/automation-worker";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization") ?? "";
  if (!secret || secret.length < 32) return new Response(null, { status: 503 });
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(provided);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return new Response(null, { status: 403 });
  const [automation, notifications] = await Promise.allSettled([runAutomationTick(secret), runStoreNotifications()]);
  if (notifications.status === "rejected") console.error("Store mail queue could not be processed");
  if (automation.status === "rejected") throw automation.reason;
  return Response.json(automation.value);
}
