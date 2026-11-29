-- ============================================================================
-- Migration: 009_security_hardening
-- Purpose: Harden RLS policies, column privileges, SECURITY DEFINER functions,
--          RPC execution grants, public catalogue visibility, and Realtime
-- Sprint: 1 — Foundation Security Hardening (Pre-Migration)
-- Compatibility: PostgreSQL 17.12 / Supabase
-- ============================================================================

-- ── 1. Fix SECURITY DEFINER & helper functions (immutable search_path) ──────
-- Fixes Supabase Security Advisor `function_search_path_mutable` and handles
-- null-email edge cases on auth signup triggers.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (auth_user_id, email, name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name')
  )
  ON CONFLICT (auth_user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.current_user_id() SET search_path = public;
ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.generate_order_number() SET search_path = public;
ALTER FUNCTION public.reserve_inventory(UUID, TEXT, INT, TEXT, TIMESTAMPTZ) SET search_path = public;
ALTER FUNCTION public.consume_reservation(TEXT, TEXT) SET search_path = public;
ALTER FUNCTION public.cleanup_expired_reservations() SET search_path = public;

-- Fix PostgreSQL enum cast in release_reservation() from 008 (CASE returns TEXT
-- unless explicitly cast to reservation_state) and pin search_path = public.
CREATE OR REPLACE FUNCTION public.release_reservation(
  p_reference TEXT,
  p_reason    TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_res public.inventory_reservations%ROWTYPE;
BEGIN
  SELECT * INTO v_res
  FROM public.inventory_reservations
  WHERE reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_res.state IN ('released', 'expired', 'consumed') THEN
    RETURN;
  END IF;

  UPDATE public.inventory_balances
  SET reserved = GREATEST(0, reserved - v_res.quantity), updated_at = NOW()
  WHERE variant_id = v_res.variant_id AND location_id = v_res.location_id;

  UPDATE public.inventory_reservations
  SET state = CASE
    WHEN p_reason = 'expired' THEN 'expired'::public.reservation_state
    ELSE 'released'::public.reservation_state
  END
  WHERE reference = p_reference;

  INSERT INTO public.inventory_movements (variant_id, location_id, delta, reason, reference)
  VALUES (v_res.variant_id, v_res.location_id, 0, 'reservation_released:' || p_reason, p_reference);
END;
$$;

-- ── 2. Restrict privileged RPC execution to service_role ─────────────────────
-- By default PostgreSQL grants EXECUTE on new public functions to PUBLIC.
-- Server-only RPCs must not be exposed via public PostgREST /rest/v1/rpc/*.
REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_order_number() TO service_role;

REVOKE ALL ON FUNCTION public.get_story_by_share_token(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_story_by_share_token(TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.reserve_inventory(UUID, TEXT, INT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_inventory(UUID, TEXT, INT, TEXT, TIMESTAMPTZ) TO service_role;

REVOKE ALL ON FUNCTION public.consume_reservation(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_reservation(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.cleanup_expired_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO service_role;

-- ── 3. Prevent user self-unsuspension & role escalation ──────────────────────
-- Restrict users UPDATE to name & phone only; forbid updating status or email.
-- Suspended users cannot modify their profile row.
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;
REVOKE INSERT, DELETE ON public.users FROM anon, authenticated;
REVOKE UPDATE ON public.users FROM anon, authenticated;
GRANT UPDATE (name, phone) ON public.users TO authenticated;

DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE TO authenticated
  USING (auth.uid() = auth_user_id AND status = 'active')
  WITH CHECK (auth.uid() = auth_user_id AND status = 'active');

-- ── 4. Lock down coupons to server-side validation only ───────────────────────
-- Prevents scraping active/VIP promo codes via public PostgREST REST queries.
DROP POLICY IF EXISTS "coupons_public_read" ON public.coupons;
CREATE POLICY "coupons_deny_all" ON public.coupons
  FOR ALL USING (FALSE);

-- ── 5. Prevent unauthorized return insertion & state manipulation ────────────
-- Customers can only request returns on their own fulfilled orders, up to the
-- purchased quantity, with server-managed fields null/initial.
REVOKE INSERT, UPDATE, DELETE ON public.returns FROM anon, authenticated;
GRANT INSERT (order_item_id, reason, evidence_keys, quantity) ON public.returns TO authenticated;

DROP POLICY IF EXISTS "returns_insert_own" ON public.returns;
CREATE POLICY "returns_insert_own" ON public.returns
  FOR INSERT TO authenticated
  WITH CHECK (
    state = 'requested'
    AND reverse_shipment_id IS NULL
    AND refund_id IS NULL
    AND exchange_order_id IS NULL
    AND resolution IS NULL
    AND staff_notes IS NULL
    AND returns.quantity > 0
    AND EXISTS (
      SELECT 1
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = returns.order_item_id
        AND o.user_id = public.current_user_id()
        AND o.status = 'fulfilled'
        AND returns.quantity <= oi.quantity
    )
  );

-- ── 6. Prevent review moderation & verified_purchase tampering ───────────────
REVOKE INSERT, UPDATE, DELETE ON public.reviews FROM anon, authenticated;
GRANT INSERT (user_id, product_id, rating, title, body) ON public.reviews TO authenticated;
GRANT UPDATE (rating, title, body) ON public.reviews TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_customer_review_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Any customer edit resets moderation status back to pending for re-review
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.moderation_status := 'pending';
    NEW.verified_purchase := OLD.verified_purchase;
    NEW.user_id := OLD.user_id;
    NEW.product_id := OLD.product_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reviews_customer_guard ON public.reviews;
CREATE TRIGGER reviews_customer_guard
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_review_update();

DROP POLICY IF EXISTS "reviews_select_own" ON public.reviews;
CREATE POLICY "reviews_select_own" ON public.reviews
  FOR SELECT TO authenticated
  USING (user_id = public.current_user_id());

DROP POLICY IF EXISTS "reviews_insert_own" ON public.reviews;
CREATE POLICY "reviews_insert_own" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = public.current_user_id()
    AND moderation_status = 'pending'
    AND verified_purchase = FALSE
  );

DROP POLICY IF EXISTS "reviews_update_own" ON public.reviews;
CREATE POLICY "reviews_update_own" ON public.reviews
  FOR UPDATE TO authenticated
  USING (user_id = public.current_user_id())
  WITH CHECK (
    user_id = public.current_user_id()
    AND moderation_status = 'pending'
  );

-- ── 7. Prevent story moderation tampering & ownership hijacking ──────────────
REVOKE INSERT, UPDATE, DELETE ON public.stories FROM anon, authenticated;
GRANT INSERT (physical_item_id, owner_id, visibility, content, media_keys, share_token) ON public.stories TO authenticated;
GRANT UPDATE (visibility, content, media_keys, share_token, deleted, deleted_at) ON public.stories TO authenticated;
GRANT DELETE ON public.stories TO authenticated;

DROP POLICY IF EXISTS "stories_insert_own" ON public.stories;
CREATE POLICY "stories_insert_own" ON public.stories
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = public.current_user_id()
    AND moderation_state = 'approved'
    AND EXISTS (
      SELECT 1 FROM public.physical_items pi
      WHERE pi.id = physical_item_id
        AND pi.owner_id = public.current_user_id()
    )
  );

DROP POLICY IF EXISTS "stories_update_own" ON public.stories;
CREATE POLICY "stories_update_own" ON public.stories
  FOR UPDATE TO authenticated
  USING (
    owner_id = public.current_user_id()
    AND moderation_state != 'removed'
  )
  WITH CHECK (
    owner_id = public.current_user_id()
    AND moderation_state != 'removed'
  );

REVOKE INSERT, UPDATE, DELETE ON public.story_reports FROM anon, authenticated;
GRANT INSERT (story_id, reporter_id, reason, details) ON public.story_reports TO anon, authenticated;

DROP POLICY IF EXISTS "story_reports_insert_own" ON public.story_reports;
CREATE POLICY "story_reports_insert_own" ON public.story_reports
  FOR INSERT WITH CHECK (
    status = 'open'
    AND (reporter_id IS NULL OR reporter_id = public.current_user_id())
  );

-- ── 8. Tighten public catalogue visibility & guest cart isolation ────────────
-- Product media metadata only visible for active products
DROP POLICY IF EXISTS "media_public_read" ON public.product_media;
CREATE POLICY "media_public_read" ON public.product_media
  FOR SELECT USING (
    product_id IN (SELECT id FROM public.products WHERE status = 'active')
  );

-- Public inventory balances limited to active variants of active products
-- (Preserves PDP/collection stock awareness while hiding draft/archived SKUs)
DROP POLICY IF EXISTS "inv_balance_public_read" ON public.inventory_balances;
CREATE POLICY "inv_balance_public_read" ON public.inventory_balances
  FOR SELECT USING (
    variant_id IN (
      SELECT pv.id
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
      WHERE pv.active = TRUE AND p.status = 'active'
    )
  );

-- Harden guest cart policy against empty-string app.session_id matches
DROP POLICY IF EXISTS "carts_own" ON public.carts;
CREATE POLICY "carts_own" ON public.carts
  FOR ALL USING (
    user_id = public.current_user_id()
    OR (
      session_id IS NOT NULL
      AND session_id <> ''
      AND session_id = NULLIF(current_setting('app.session_id', TRUE), '')
    )
  );

DROP POLICY IF EXISTS "cart_items_own" ON public.cart_items;
CREATE POLICY "cart_items_own" ON public.cart_items
  FOR ALL USING (
    cart_id IN (
      SELECT id FROM public.carts
      WHERE user_id = public.current_user_id()
         OR (
           session_id IS NOT NULL
           AND session_id <> ''
           AND session_id = NULLIF(current_setting('app.session_id', TRUE), '')
         )
    )
  );

-- ── 9. Enable Supabase Realtime on inventory_balances ────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'inventory_balances'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_balances;
  END IF;
END
$$;
