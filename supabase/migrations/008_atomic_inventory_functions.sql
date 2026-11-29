-- ============================================================================
-- Migration: 008_atomic_inventory_functions
-- Purpose: PostgreSQL RPC functions for atomic inventory operations
-- Sprint: 4 — Cart & Inventory
--
-- These functions run inside database transactions with proper row locking.
-- Never manage inventory from application code without calling these functions.
-- ============================================================================

-- ── reserve_inventory ────────────────────────────────────────────────────────
-- Atomically reserves stock for a checkout.
-- Returns the new reservation UUID on success.
-- Raises exception P0001 if insufficient stock.
CREATE OR REPLACE FUNCTION reserve_inventory(
  p_variant_id    UUID,
  p_location_id   TEXT,
  p_quantity      INT,
  p_reference     TEXT,
  p_expires_at    TIMESTAMPTZ
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  v_on_hand       INT;
  v_reserved      INT;
  v_safety_stock  INT;
  v_ats           INT;
  v_reservation_id UUID;
BEGIN
  -- Acquire row lock to prevent concurrent reservations
  SELECT on_hand, reserved, safety_stock
  INTO v_on_hand, v_reserved, v_safety_stock
  FROM inventory_balances
  WHERE variant_id = p_variant_id AND location_id = p_location_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant % not found in location %', p_variant_id, p_location_id
      USING ERRCODE = 'P0001';
  END IF;

  v_ats := v_on_hand - v_reserved - v_safety_stock;

  IF v_ats < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock: available %, requested %', v_ats, p_quantity
      USING ERRCODE = 'P0001';
  END IF;

  -- Increment reserved count
  UPDATE inventory_balances
  SET reserved = reserved + p_quantity, updated_at = NOW()
  WHERE variant_id = p_variant_id AND location_id = p_location_id;

  -- Create reservation record
  INSERT INTO inventory_reservations (
    reference, variant_id, location_id, quantity, expires_at, state
  ) VALUES (
    p_reference, p_variant_id, p_location_id, p_quantity, p_expires_at, 'active'
  )
  RETURNING id INTO v_reservation_id;

  -- Log the movement
  INSERT INTO inventory_movements (variant_id, location_id, delta, reason, reference)
  VALUES (p_variant_id, p_location_id, 0, 'reservation_created', p_reference);

  RETURN v_reservation_id;
END;
$$;

-- ── consume_reservation ───────────────────────────────────────────────────────
-- Converts an active reservation into a sale.
-- Decrements on_hand and reserved. Marks reservation consumed.
-- Idempotent: safe to call multiple times with the same reference.
CREATE OR REPLACE FUNCTION consume_reservation(
  p_reference TEXT,
  p_order_id  TEXT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_res inventory_reservations%ROWTYPE;
BEGIN
  -- Lock the reservation row
  SELECT * INTO v_res
  FROM inventory_reservations
  WHERE reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reservation % not found', p_reference;
  END IF;

  -- Idempotent: already consumed
  IF v_res.state = 'consumed' THEN
    RETURN;
  END IF;

  IF v_res.state != 'active' THEN
    RAISE EXCEPTION 'Cannot consume reservation in state %', v_res.state;
  END IF;

  -- Decrement both on_hand and reserved
  UPDATE inventory_balances
  SET
    on_hand = on_hand - v_res.quantity,
    reserved = reserved - v_res.quantity,
    updated_at = NOW()
  WHERE variant_id = v_res.variant_id AND location_id = v_res.location_id;

  -- Mark reservation consumed
  UPDATE inventory_reservations
  SET state = 'consumed'
  WHERE reference = p_reference;

  -- Record sale movement (immutable ledger)
  INSERT INTO inventory_movements (variant_id, location_id, delta, reason, reference)
  VALUES (v_res.variant_id, v_res.location_id, -v_res.quantity, 'sale', p_order_id);
END;
$$;

-- ── release_reservation ───────────────────────────────────────────────────────
-- Releases an active reservation (checkout abandoned, payment failed, expired).
-- Decrements reserved. Idempotent.
CREATE OR REPLACE FUNCTION release_reservation(
  p_reference TEXT,
  p_reason    TEXT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_res inventory_reservations%ROWTYPE;
BEGIN
  SELECT * INTO v_res
  FROM inventory_reservations
  WHERE reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN; -- Already released or never created
  END IF;

  IF v_res.state IN ('released', 'expired', 'consumed') THEN
    RETURN; -- Idempotent
  END IF;

  -- Decrement reserved
  UPDATE inventory_balances
  SET reserved = GREATEST(0, reserved - v_res.quantity), updated_at = NOW()
  WHERE variant_id = v_res.variant_id AND location_id = v_res.location_id;

  -- Update reservation state
  UPDATE inventory_reservations
  SET state = CASE WHEN p_reason = 'expired' THEN 'expired' ELSE 'released' END
  WHERE reference = p_reference;

  -- Record movement
  INSERT INTO inventory_movements (variant_id, location_id, delta, reason, reference)
  VALUES (v_res.variant_id, v_res.location_id, 0, 'reservation_released:' || p_reason, p_reference);
END;
$$;

-- ── cleanup_expired_reservations ──────────────────────────────────────────────
-- Called by scheduled job to release all expired active reservations.
-- Returns count of released reservations.
CREATE OR REPLACE FUNCTION cleanup_expired_reservations()
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
  v_ref TEXT;
  v_count INT := 0;
BEGIN
  FOR v_ref IN
    SELECT reference FROM inventory_reservations
    WHERE state = 'active' AND expires_at < NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM release_reservation(v_ref, 'expired');
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
