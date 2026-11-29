-- ============================================================================
-- Migration: 005_shipments_and_returns
-- Purpose: Shipments, returns, exchanges
-- Sprint: 6 — Orders & Fulfilment
-- ============================================================================

-- ── Shipments ────────────────────────────────────────────────────────────────
CREATE TABLE shipments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                UUID NOT NULL REFERENCES orders(id),
  provider                TEXT NOT NULL DEFAULT 'shiprocket',
  provider_order_id       TEXT,     -- Shiprocket order ID
  provider_shipment_id    TEXT,     -- Shiprocket shipment ID
  awb                     TEXT UNIQUE,  -- Air waybill / tracking number
  courier                 TEXT,
  label_url               TEXT,
  status                  shipment_status NOT NULL DEFAULT 'not_fulfilled',
  tracking_events         JSONB,
  shipped_at              TIMESTAMPTZ,
  delivered_at            TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shipments_order ON shipments(order_id);
CREATE INDEX idx_shipments_awb ON shipments(awb);

CREATE TRIGGER shipments_updated_at
  BEFORE UPDATE ON shipments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Returns / Exchanges ───────────────────────────────────────────────────────
CREATE TABLE returns (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id           UUID NOT NULL REFERENCES order_items(id),
  reason                  TEXT NOT NULL,
  evidence_keys           TEXT[],  -- Storage keys for damage photos etc.
  quantity                INT NOT NULL CHECK (quantity > 0),
  state                   return_state NOT NULL DEFAULT 'requested',
  reverse_shipment_id     UUID REFERENCES shipments(id),
  refund_id               UUID REFERENCES refunds(id),
  exchange_order_id       UUID REFERENCES orders(id),
  resolution              return_resolution,
  staff_notes             TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_returns_order_item ON returns(order_item_id);

CREATE TRIGGER returns_updated_at
  BEFORE UPDATE ON returns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── RLS Policies ─────────────────────────────────────────────────────────────
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shipments_own" ON shipments
  FOR SELECT USING (
    order_id IN (SELECT id FROM orders WHERE user_id = current_user_id())
  );

ALTER TABLE returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "returns_select_own" ON returns
  FOR SELECT USING (
    order_item_id IN (
      SELECT oi.id FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.user_id = current_user_id()
    )
  );

CREATE POLICY "returns_insert_own" ON returns
  FOR INSERT WITH CHECK (
    order_item_id IN (
      SELECT oi.id FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.user_id = current_user_id()
    )
  );
