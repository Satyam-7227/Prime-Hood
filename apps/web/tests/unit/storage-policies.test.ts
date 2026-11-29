import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { hasPermission } from "@/lib/auth/rbac";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const MIGRATIONS_DIR = path.join(REPO_ROOT, "supabase", "migrations");
const stripSqlComments = (sql: string) =>
  sql.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
const MIGRATION_010 = stripSqlComments(
  fs.readFileSync(path.join(MIGRATIONS_DIR, "010_storage_policies.sql"), "utf8")
);
const MIGRATION_009 = stripSqlComments(
  fs.readFileSync(path.join(MIGRATIONS_DIR, "009_security_hardening.sql"), "utf8")
);

describe("010_storage_policies.sql security invariants", () => {
  it("does not alter storage.objects ownership or table definition", () => {
    expect(MIGRATION_010).not.toMatch(/ALTER\s+TABLE\s+storage\.objects/i);
  });

  it("drops policies idempotently before creating all 7 expected storage policies", () => {
    const expectedPolicies = [
      "product_assets_public_read",
      "product_assets_staff_insert",
      "product_assets_staff_update",
      "product_assets_staff_delete",
      "customer_memories_select_own",
      "customer_memories_insert_own",
      "customer_memories_delete_own",
    ];
    for (const name of expectedPolicies) {
      expect(MIGRATION_010).toContain(`DROP POLICY IF EXISTS "${name}" ON storage.objects;`);
      expect(MIGRATION_010).toContain(`CREATE POLICY "${name}"`);
    }
  });

  it("uses auth.uid() rather than public.current_user_id() for Storage ownership", () => {
    expect(MIGRATION_010).toContain("auth.uid()");
    expect(MIGRATION_010).not.toMatch(/\bcurrent_user_id\s*\(/i);
  });

  it("never exposes customer-memories via anon policies or client UPDATE", () => {
    expect(MIGRATION_010).not.toMatch(
      /CREATE\s+POLICY\s+"customer_memories_[^"]*"[\s\S]*?FOR\s+UPDATE/i
    );
    expect(MIGRATION_010).not.toMatch(
      /CREATE\s+POLICY\s+"customer_memories_[^"]*"[\s\S]*?TO\s+[^;]*\banon\b/i
    );
    expect(MIGRATION_010).toContain("(storage.foldername(name))[1] = (SELECT auth.uid()::text)");
  });

  it("aligns product-assets write roles with RBAC and enforces active status and AAL2 MFA", () => {
    expect(hasPermission("owner", "media:write")).toBe(true);
    expect(hasPermission("admin", "products:write")).toBe(true);
    expect(hasPermission("content", "media:write")).toBe(true);
    expect(hasPermission("inventory", "media:write")).toBe(false);
    expect(hasPermission("inventory", "products:write")).toBe(false);

    expect(MIGRATION_010).toContain("u.status = 'active'");
    expect(MIGRATION_010).toContain("ur.role IN ('owner', 'admin')");
    expect(MIGRATION_010).toContain("ur.role = 'content'");
    expect(MIGRATION_010).toContain("auth.jwt() ->> 'aal'");
    expect(MIGRATION_010).toContain("'aal2'");

    // Staff checks depend on 009 revoking user_roles writes and profile status/role escalation
    expect(MIGRATION_009).toContain(
      "REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;"
    );
    expect(MIGRATION_009).toContain("GRANT UPDATE (name, phone) ON public.users TO authenticated;");
  });
});
