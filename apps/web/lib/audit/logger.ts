import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/supabase/database.types";

interface AuditEntry {
  actorId: string | null;
  actorRole: UserRole | null;
  action: string;
  entity: string;
  entityId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

/**
 * Write an immutable audit log entry.
 * Call this for every admin action, privilege change, payment event,
 * stock adjustment, refund, export, ownership transfer, story visibility change.
 *
 * Uses the admin client so the write always succeeds regardless of RLS.
 * Audit logs are INSERT-only — no UPDATE or DELETE RLS policy exists.
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase.from("audit_logs").insert({
    actor_id: entry.actorId,
    actor_role: entry.actorRole,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    before_summary: (entry.before ?? null) as import("@/lib/supabase/database.types").Json | null,
    after_summary: (entry.after ?? null) as import("@/lib/supabase/database.types").Json | null,
    ip: entry.ip ?? null,
    user_agent: entry.userAgent ?? null,
  });

  if (error) {
    // Log to console/Sentry but do not throw — audit failure must not break the action
    console.error("[AuditLog] Failed to write audit entry:", error.message, entry);
  }
}

/**
 * Common audit action constants.
 * Always use these constants — do not use raw strings.
 */
export const AUDIT_ACTIONS = {
  // Auth
  STAFF_LOGIN: "staff:login",
  STAFF_LOGOUT: "staff:logout",
  ROLE_ASSIGNED: "staff:role_assigned",
  ROLE_REVOKED: "staff:role_revoked",
  MFA_ENABLED: "staff:mfa_enabled",
  SESSION_REVOKED: "staff:session_revoked",

  // Products
  PRODUCT_CREATED: "product:created",
  PRODUCT_UPDATED: "product:updated",
  PRODUCT_ARCHIVED: "product:archived",
  PRODUCT_PUBLISHED: "product:published",

  // Inventory
  STOCK_RECEIVED: "inventory:stock_received",
  STOCK_ADJUSTED: "inventory:stock_adjusted",
  RESERVATION_CREATED: "inventory:reservation_created",
  RESERVATION_RELEASED: "inventory:reservation_released",
  RESERVATION_CONSUMED: "inventory:reservation_consumed",

  // Orders
  ORDER_CREATED: "order:created",
  ORDER_CANCELLED: "order:cancelled",
  ORDER_REFUND_INITIATED: "order:refund_initiated",

  // Payments
  PAYMENT_VERIFIED: "payment:verified",
  PAYMENT_FAILED: "payment:failed",
  REFUND_CREATED: "refund:created",
  REFUND_FAILED: "refund:failed",

  // Stories
  STORY_VISIBILITY_CHANGED: "story:visibility_changed",
  STORY_OWNERSHIP_TRANSFERRED: "story:ownership_transferred",
  STORY_MEDIA_DELETED: "story:media_deleted",
  STORY_MODERATED: "story:moderated",

  // Admin
  SETTINGS_CHANGED: "settings:changed",
  DATA_EXPORTED: "data:exported",
  CUSTOMER_ACCOUNT_SUSPENDED: "customer:suspended",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
