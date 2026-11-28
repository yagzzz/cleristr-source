// @vitest-environment node
import { createHmac } from "node:crypto";
import { expect, it } from "vitest";
import { verifyResendWebhook } from "./resend-webhook";

it("verifies the exact signed payload and rejects stale or modified deliveries", () => {
  const key = Buffer.alloc(32, 63);
  const secret = `whsec_${key.toString("base64")}`;
  const body = '{"type":"email.received"}';
  const id = "msg_fixture";
  const ts = 1770000000;
  const signature = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
  const headers = new Headers({ "svix-id": id, "svix-timestamp": String(ts), "svix-signature": `v1,invalid v1,${signature}` });
  expect(verifyResendWebhook(body, headers, secret, ts * 1000)).toBe(true);
  expect(verifyResendWebhook(body + " ", headers, secret, ts * 1000)).toBe(false);
  expect(verifyResendWebhook(body, headers, secret, (ts + 301) * 1000)).toBe(false);
  expect(verifyResendWebhook(body, headers, secret, (ts - 301) * 1000)).toBe(false);
});
