import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/supabase/database.types";

/**
 * Role hierarchy — higher index = more privileged.
 * Used for minimum-role checks.
 */
const ROLE_HIERARCHY: UserRole[] = [
  "analyst",
  "support",
  "content",
  "inventory",
  "fulfilment",
  "finance",
  "admin",
  "owner",
];

/**
 * Permission map — what each role can do.
 * Deny-by-default: if action not listed, it is denied.
 */
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  owner: ["*"], // All permissions
  admin: [
    "products:*",
    "orders:*",
    "customers:read",
    "customers:support",
    "promotions:*",
    "content:*",
    "stories:*",
    "reports:read",
    "settings:read",
    "settings:write",
    "staff:invite",
    "staff:assign",
    "refunds:create",
    "shipments:*",
  ],
  inventory: [
    "products:read",
    "inventory:*",
    "reports:inventory",
  ],
  fulfilment: [
    "orders:read",
    "orders:fulfil",
    "orders:cancel",
    "shipments:*",
    "returns:process",
  ],
  support: [
    "customers:read",
    "orders:read",
    "returns:read",
    "returns:request",
    "support_notes:*",
  ],
  finance: [
    "orders:read",
    "payments:read",
    "refunds:*",
    "reports:read",
    "reports:financial",
    "reports:reconciliation",
  ],
  content: [
    "products:read",
    "products:write",
    "collections:*",
    "media:*",
    "content:*",
    "stories:moderate",
  ],
  analyst: [
    "reports:read",
    "analytics:read",
  ],
};

/**
 * Check if a user has a specific permission.
 * Owners have wildcard access.
 */
export function hasPermission(role: UserRole, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  if (perms.includes("*")) return true;

  const [resource] = permission.split(":");
  return (
    perms.includes(permission) ||
    perms.includes(`${resource}:*`) ||
    perms.includes("*")
  );
}

/**
 * Get the authenticated user and their role from the server context.
 * Returns null if not authenticated or not a staff member.
 */
export async function getAuthenticatedStaff(userId: string): Promise<{
  userId: string;
  role: UserRole;
} | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .single();

  if (error || !data) return null;

  return { userId, role: data.role as UserRole };
}

/**
 * Require a minimum role level. Throws if unauthorized.
 * Use in admin Route Handlers after verifying session.
 */
export function requireMinRole(userRole: UserRole, minimumRole: UserRole): void {
  const userIndex = ROLE_HIERARCHY.indexOf(userRole);
  const minIndex = ROLE_HIERARCHY.indexOf(minimumRole);

  if (userIndex < minIndex) {
    throw new Error(`Insufficient permissions: requires at least ${minimumRole}`);
  }
}

/**
 * Require an exact permission. Throws if unauthorized.
 */
export function requirePermission(userRole: UserRole, permission: string): void {
  if (!hasPermission(userRole, permission)) {
    throw new Error(`Insufficient permissions: requires ${permission}`);
  }
}
