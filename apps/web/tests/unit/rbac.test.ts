import { describe, it, expect } from "vitest";
import { hasPermission, requireMinRole, requirePermission } from "@/lib/auth/rbac";

describe("Admin RBAC", () => {
  describe("hasPermission", () => {
    it("grants owner wildcard access to every permission", () => {
      expect(hasPermission("owner", "audit:read")).toBe(true);
      expect(hasPermission("owner", "refunds:create")).toBe(true);
      expect(hasPermission("owner", "anything:custom")).toBe(true);
    });

    it("grants wildcard resource permissions accurately", () => {
      expect(hasPermission("inventory", "inventory:adjust")).toBe(true);
      expect(hasPermission("inventory", "products:read")).toBe(true);
      expect(hasPermission("inventory", "products:write")).toBe(false);
    });

    it("enforces deny-by-default across roles", () => {
      expect(hasPermission("analyst", "reports:read")).toBe(true);
      expect(hasPermission("analyst", "refunds:create")).toBe(false);
      expect(hasPermission("support", "orders:read")).toBe(true);
      expect(hasPermission("support", "orders:cancel")).toBe(false);
      expect(hasPermission("finance", "refunds:create")).toBe(true);
      expect(hasPermission("finance", "orders:read")).toBe(true);
      expect(hasPermission("finance", "reports:read")).toBe(true);
      expect(hasPermission("finance", "staff:assign")).toBe(false);
    });
  });

  describe("requireMinRole", () => {
    it("allows equal or higher roles and throws for lower roles", () => {
      expect(() => requireMinRole("owner", "admin")).not.toThrow();
      expect(() => requireMinRole("admin", "admin")).not.toThrow();
      expect(() => requireMinRole("support", "admin")).toThrow(/Insufficient permissions/);
      expect(() => requireMinRole("analyst", "fulfilment")).toThrow(/Insufficient permissions/);
    });
  });

  describe("requirePermission", () => {
    it("throws when role lacks required permission", () => {
      expect(() => requirePermission("content", "stories:moderate")).not.toThrow();
      expect(() => requirePermission("content", "refunds:create")).toThrow(/Insufficient permissions/);
    });
  });
});
