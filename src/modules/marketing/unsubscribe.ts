import { createHmac, timingSafeEqual } from "node:crypto";

export function unsubscribeToken(userId: string, secret: string) {
  const encoded = Buffer.from(userId).toString("base64url");
  return `${encoded}.${createHmac("sha256", secret).update(`unsubscribe:${encoded}`).digest("base64url")}`;
}

export function unsubscribeUser(token: string, secret: string) {
  const [encoded, tag, extra] = token.split(".");
  if (!encoded || !tag || extra || !/^[A-Za-z0-9_-]{1,160}$/.test(encoded) || !/^[A-Za-z0-9_-]{43}$/.test(tag)) return null;
  const expected = createHmac("sha256", secret).update(`unsubscribe:${encoded}`).digest();
  const provided = Buffer.from(tag, "base64url");
  return provided.length === expected.length && timingSafeEqual(provided, expected) ? Buffer.from(encoded, "base64url").toString() : null;
}
