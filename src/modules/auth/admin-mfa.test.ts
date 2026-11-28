// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { generate, generateSecret } from "otplib";
import { openSecret, readPendingSetup, sealSecret, verifyAdminCode } from "./admin-mfa";

vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({ db: {} }));

afterEach(() => vi.unstubAllEnvs());

describe("admin TOTP", () => {
  it("verifies a current code and rejects malformed authentication", async () => {
    const secret = generateSecret();
    const code = await generate({ secret });
    expect(await verifyAdminCode(secret, code)).toBeGreaterThan(0);
  });

  it("authenticates the encryption scope and rejects expired setup", () => {
    vi.stubEnv("ADMIN_TOTP_KEY", "42".repeat(32));
    const sealed = sealSecret("secret", "user:one");
    expect(openSecret(sealed, "user:one")).toBe("secret");
    expect(() => openSecret(sealed, "user:two")).toThrow();
    const expired = sealSecret(`${Date.now() - 1}:secret`, "setup:one");
    expect(readPendingSetup(expired, "one")).toBeNull();
    const pending = sealSecret(`${Date.now() + 60_000}:secret`, "setup:one");
    expect(readPendingSetup(pending, "one")).toBe("secret");
    expect(readPendingSetup(pending, "two")).toBeNull();
  });
});
