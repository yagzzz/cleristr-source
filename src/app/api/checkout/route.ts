import { NextResponse } from "next/server";
import { getCurrentUser } from "@/modules/auth/session";
import { enforceRateLimit, RateLimitError } from "@/modules/auth/rate-limit";
import { executeCheckout } from "@/modules/checkout/service";
import { getLocale } from "@/i18n/server";
import { localizeMessage } from "@/i18n/server-messages";

export const runtime = "nodejs";

function requestIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  const locale = await getLocale();
  if (Number(request.headers.get("content-length") || 0) > 64_000) {
    return NextResponse.json({ message: localizeMessage("İstek çok büyük.", locale) }, { status: 413 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: localizeMessage("Satın almak için giriş yapın.", locale) }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const ip = requestIp(request);
  try {
    await enforceRateLimit({ action: "checkout", key: ip, limit: 5, windowSeconds: 900, blockSeconds: 900 });
    const payload = await request.json();
    const result = await executeCheckout(payload, { userId: user.id, userIp: ip });
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json({ message: localizeMessage("Çok fazla deneme yapıldı. Lütfen daha sonra yeniden deneyin.", locale) }, { status: 429 });
    }
    return NextResponse.json(
      { message: localizeMessage("Ödeme şu anda başlatılamadı. Sepeti kontrol edip yeniden deneyin.", locale) },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }
}
