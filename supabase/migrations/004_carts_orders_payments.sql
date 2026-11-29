-- ============================================================================
-- Migration: 004_carts_orders_payments
-- Purpose: Cart, checkout, orders, payments, refunds, coupons
-- Sprint: 4-5 — Cart, Inventory, Checkout & Payments
-- MONEY RULE: All amounts in PAISE (integer). Never floating-point rupees.
-- ============================================================================

-- ── Coupons ───────────────────────────────────────────────────────────────────
CREATE TABLE coupons (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                    TEXT NOT NULL,
  discount_type           discount_type NOT NULL,
  discount_value          BIGINT NOT NULL CHECK (discount_value > 0),
  -- For percentage: value is basis points (e.g., 1000 = 10%)
  -- For fixed_paise: value is paise (e.g., 10000 = ₹100)
  minimum_order_paise     BIGINT NOT NULL DEFAULT 0,
  usage_limit             INT,  -- NULL = unlimited
  per_customer_limit      INT NOT NULL DEFAULT 1,
  usage_count             INT NOT NULL DEFAULT 0,
  valid_from              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_to                TIMESTAMPTZ,
  eligible_product_ids    UUID[],  -- NULL = all products
  active                  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Case-insensitive unique code
CREATE UNIQUE INDEX idx_coupons_code ON coupons(UPPER(code));

-- ── Carts ────────────────────────────────────────────────────────────────────
CREATE TABLE carts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  session_id      TEXT,  -- For guest carts
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cart_has_owner CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE INDEX idx_carts_user ON carts(user_id);
CREATE INDEX idx_carts_session ON carts(session_id);

CREATE TRIGGER carts_updated_at
  BEFORE UPDATE ON carts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Cart Items ────────────────────────────────────────────────────────────────
CREATE TABLE cart_items (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id                 UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id              UUID NOT NULL REFERENCES product_variants(id),
  quantity                INT NOT NULL CHECK (quantity > 0),
  price_paise_snapshot    BIGINT NOT NULL,  -- Price at time of add (recalculated at checkout)
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(cart_id, variant_id)
);

CREATE TRIGGER cart_items_updated_at
  BEFORE UPDATE ON cart_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Orders ────────────────────────────────────────────────────────────────────
CREATE TABLE orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number        TEXT NOT NULL UNIQUE,  -- Human-readable: PH-2026-00001
  user_id             UUID NOT NULL REFERENCES users(id),
  address_snapshot    JSONB NOT NULL,  -- Immutable address at order time
  coupon_code         TEXT,
  subtotal_paise      BIGINT NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise      BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  shipping_paise      BIGINT NOT NULL DEFAULT 0 CHECK (shipping_paise >= 0),
  tax_paise           BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise         BIGINT NOT NULL CHECK (total_paise >= 0),
  status              order_status NOT NULL DEFAULT 'pending_payment',
  notes               TEXT,
  idempotency_key     TEXT NOT NULL UNIQUE,  -- Prevents double-click orders
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_number ON orders(order_number);

-- Generate human-readable order numbers: PH-YYYY-NNNNN
CREATE SEQUENCE IF NOT EXISTS order_number_seq;
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'PH-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('order_number_seq')::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Order Items (Immutable Snapshot) ─────────────────────────────────────────
CREATE TABLE order_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id          UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  sku_snapshot        TEXT NOT NULL,
  item_snapshot       JSONB NOT NULL,  -- name, size, colour, image, all immutable
  quantity            INT NOT NULL CHECK (quantity > 0),
  unit_price_paise    BIGINT NOT NULL CHECK (unit_price_paise > 0),
  tax_paise           BIGINT NOT NULL DEFAULT 0,
  reservation_ref     TEXT,  -- Link to inventory_reservations.reference
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- No UPDATE trigger — order items are immutable after creation
);

CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ── Payments ──────────────────────────────────────────────────────────────────
CREATE TABLE payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            UUID NOT NULL REFERENCES orders(id),
  provider            TEXT NOT NULL DEFAULT 'razorpay',
  provider_order_id   TEXT NOT NULL UNIQUE,  -- Razorpay order ID
  provider_payment_id TEXT UNIQUE,            -- Razorpay payment ID (set after capture)
  amount_paise        BIGINT NOT NULL CHECK (amount_paise > 0),
  currency            TEXT NOT NULL DEFAULT 'INR',
  status              payment_status NOT NULL DEFAULT 'created',
  method              TEXT,  -- 'upi', 'card', 'netbanking', 'wallet'
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_provider_order ON payments(provider_order_id);

CREATE TRIGGER payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Payment Events (Webhook Inbox) ───────────────────────────────────────────
CREATE TABLE payment_events (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_event_id   TEXT NOT NULL UNIQUE,  -- Deduplication key
  payment_id          UUID REFERENCES payments(id),
  raw_payload_ref     TEXT NOT NULL,  -- Storage key for full payload
  signature_valid     BOOLEAN NOT NULL,
  processing_state    payment_event_state NOT NULL DEFAULT 'pending',
  error_message       TEXT,
  received_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at        TIMESTAMPTZ
);

CREATE INDEX idx_payment_events_state ON payment_events(processing_state);

-- ── Refunds ───────────────────────────────────────────────────────────────────
CREATE TABLE refunds (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id          UUID NOT NULL REFERENCES payments(id),
  amount_paise        BIGINT NOT NULL CHECK (amount_paise > 0),
  reason              TEXT NOT NULL,
  provider_refund_id  TEXT UNIQUE,
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  idempotency_key     TEXT NOT NULL UNIQUE,  -- Prevents duplicate refunds
  initiated_by        UUID REFERENCES users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER refunds_updated_at
  BEFORE UPDATE ON refunds
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Coupon Usages ────────────────────────────────────────────────────────────
CREATE TABLE coupon_usages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id       UUID NOT NULL REFERENCES coupons(id),
  user_id         UUID NOT NULL REFERENCES users(id),
  order_id        UUID NOT NULL REFERENCES orders(id),
  used_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(coupon_id, order_id)
);

-- ── RLS Policies ─────────────────────────────────────────────────────────────
-- Orders: users see only their own
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_own" ON orders
  FOR SELECT USING (user_id = current_user_id());

-- Order items: users see items for their own orders
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_items_own" ON order_items
  FOR SELECT USING (
    order_id IN (SELECT id FROM orders WHERE user_id = current_user_id())
  );

-- Payments: users can see their payment status (not sensitive details)
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payments_own" ON payments
  FOR SELECT USING (
    order_id IN (SELECT id FROM orders WHERE user_id = current_user_id())
  );

-- Payment events: service role only
ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payment_events_deny" ON payment_events FOR ALL USING (FALSE);

-- Refunds: users can see their own refunds
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "refunds_own" ON refunds
  FOR SELECT USING (
    payment_id IN (
      SELECT p.id FROM payments p
      JOIN orders o ON o.id = p.order_id
      WHERE o.user_id = current_user_id()
    )
  );

-- Carts: users access their own carts
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "carts_own" ON carts
  FOR ALL USING (
    user_id = current_user_id() OR
    session_id = current_setting('app.session_id', TRUE)
  );

ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cart_items_own" ON cart_items
  FOR ALL USING (
    cart_id IN (
      SELECT id FROM carts
      WHERE user_id = current_user_id()
      OR session_id = current_setting('app.session_id', TRUE)
    )
  );

-- Coupons: public read for active coupons (code validation is server-side)
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupons_public_read" ON coupons
  FOR SELECT USING (active = TRUE AND valid_from <= NOW() AND (valid_to IS NULL OR valid_to > NOW()));

-- Coupon usages: users see only their own coupon usage records
ALTER TABLE coupon_usages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupon_usages_own" ON coupon_usages
  FOR SELECT USING (user_id = current_user_id());
