import { createAdminClient } from "@/lib/supabase/admin";
import { writeAuditLog, AUDIT_ACTIONS } from "@/lib/audit/logger";

const DEFAULT_LOCATION_ID = process.env.DEFAULT_LOCATION_ID || "main-warehouse";

/**
 * Atomically reserve inventory for a checkout.
 *
 * Uses a PostgreSQL RPC function that:
 * 1. Acquires a row lock on inventory_balances (SELECT FOR UPDATE)
 * 2. Checks ATS (on_hand - reserved - safety_stock) >= quantity
 * 3. Increments reserved
 * 4. Inserts a reservation record
 * All in a single database transaction.
 *
 * Returns the reservation ID on success, throws on failure.
 *
 * NEVER use Redis as the only stock guard — PostgreSQL is authoritative.
 */
export async function reserveInventory(params: {
  variantId: string;
  quantity: number;
  reference: string; // Idempotency key — unique per checkout attempt
  expiresAt: Date;
  actorId: string | null;
}): Promise<{ reservationId: string }> {
  const supabase = createAdminClient();

  // Call the atomic PostgreSQL function (defined in 008_atomic_inventory_functions.sql)
  const { data, error } = await supabase.rpc("reserve_inventory", {
    p_variant_id: params.variantId,
    p_location_id: DEFAULT_LOCATION_ID,
    p_quantity: params.quantity,
    p_reference: params.reference,
    p_expires_at: params.expiresAt.toISOString(),
  });

  if (error) {
    if (error.code === "P0001") {
      // Custom PostgreSQL exception from our RPC
      throw new Error("INSUFFICIENT_STOCK");
    }
    if (error.code === "23505") {
      // Duplicate reference — reservation already exists (idempotent)
      const { data: existing } = await supabase
        .from("inventory_reservations")
        .select("id")
        .eq("reference", params.reference)
        .single();
      if (existing) return { reservationId: existing.id };
    }
    throw new Error(`Reservation failed: ${error.message}`);
  }

  const reservationId = data as string;

  await writeAuditLog({
    actorId: params.actorId,
    actorRole: null,
    action: AUDIT_ACTIONS.RESERVATION_CREATED,
    entity: "inventory_reservations",
    entityId: reservationId,
    after: {
      variantId: params.variantId,
      quantity: params.quantity,
      reference: params.reference,
    },
  });

  return { reservationId };
}

/**
 * Consume a reservation after successful payment.
 * Decrements on_hand and reserved atomically.
 * Records an inventory movement.
 * Marks reservation as consumed.
 *
 * Idempotent — safe to call multiple times with same reference.
 */
export async function consumeReservation(params: {
  reference: string;
  orderId: string;
  actorId: string | null;
}): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase.rpc("consume_reservation", {
    p_reference: params.reference,
    p_order_id: params.orderId,
  });

  if (error) {
    throw new Error(`Failed to consume reservation: ${error.message}`);
  }

  await writeAuditLog({
    actorId: params.actorId,
    actorRole: null,
    action: AUDIT_ACTIONS.RESERVATION_CONSUMED,
    entity: "inventory_reservations",
    after: { reference: params.reference, orderId: params.orderId },
  });
}

/**
 * Release a reservation (checkout abandoned, payment failed, expired).
 * Decrements reserved atomically.
 * Idempotent — if already released/consumed, is a no-op.
 */
export async function releaseReservation(params: {
  reference: string;
  reason: "abandoned" | "payment_failed" | "expired" | "cancelled";
  actorId: string | null;
}): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase.rpc("release_reservation", {
    p_reference: params.reference,
    p_reason: params.reason,
  });

  if (error) {
    throw new Error(`Failed to release reservation: ${error.message}`);
  }

  await writeAuditLog({
    actorId: params.actorId,
    actorRole: null,
    action: AUDIT_ACTIONS.RESERVATION_RELEASED,
    entity: "inventory_reservations",
    after: { reference: params.reference, reason: params.reason },
  });
}

/**
 * Get available-to-sell quantity for a variant.
 * Returns 0 if no inventory record exists.
 */
export async function getAvailableToSell(variantId: string): Promise<number> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("inventory_balances")
    .select("on_hand, reserved, safety_stock")
    .eq("variant_id", variantId)
    .eq("location_id", DEFAULT_LOCATION_ID)
    .single();

  if (error || !data) return 0;

  return Math.max(0, data.on_hand - data.reserved - data.safety_stock);
}
