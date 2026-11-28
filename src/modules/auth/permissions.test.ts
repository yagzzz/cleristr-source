import { describe, expect, it } from "vitest";
import { can, resolvePermissions } from "./permissions";

describe("admin permissions", () => {
  it("combines custom grants with built-in permissions and applies explicit denial", () => {
    const permissions = resolvePermissions("content_manager", ["audit.read"], [
      { permission: "products.update", effect: "deny" },
      { permission: "orders.read", effect: "allow" },
    ]);
    expect(permissions.has("audit.read")).toBe(true);
    expect(permissions.has("orders.read")).toBe(true);
    expect(permissions.has("products.update")).toBe(false);
    expect(resolvePermissions("owner", [], [{ permission: "admin.access", effect: "deny" }]).has("admin.access")).toBe(true);
  });
  it("gives the owner every declared permission", () => {
    expect(can("owner", "payments.refund")).toBe(true);
    expect(can("owner", "settings.update")).toBe(true);
  });

  it("keeps operational roles within their boundaries", () => {
    expect(can("order_manager", "orders.update")).toBe(true);
    expect(can("order_manager", "payments.refund")).toBe(false);
    expect(can("content_manager", "content.update")).toBe(true);
    expect(can("content_manager", "orders.update")).toBe(false);
    expect(can("marketing", "marketing.update")).toBe(true);
    expect(can("marketing", "customers.export")).toBe(false);
  });

  it("never grants admin permissions to customers", () => {
    expect(can("customer", "admin.access")).toBe(false);
  });

  it("denies unrecognized persisted roles", () => {
    expect(can("legacy_admin", "admin.access")).toBe(false);
    expect(can("constructor", "admin.access")).toBe(false);
  });
});
