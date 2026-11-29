-- ============================================================================
-- Supabase Seed — Development & Staging ONLY
-- Sprint: 1 (Foundation)
-- WARNING: NEVER run this on production. It inserts test products & coupons.
-- Automatic seeding is disabled in supabase/config.toml ([db.seed] enabled=false).
-- ============================================================================

-- ── Inventory location (populate address idempotently if empty from 003) ──────
INSERT INTO inventory_locations (id, name, address) VALUES
  ('main-warehouse', 'Main Warehouse', 'Mumbai, Maharashtra, India')
ON CONFLICT (id) DO UPDATE
  SET address = EXCLUDED.address
  WHERE inventory_locations.address IS NULL;

-- ── Sample product ────────────────────────────────────────────────────────────
INSERT INTO products (id, name, slug, description, brand, category, status, tax_category, gst_rate_bps, seo)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'PRIME Classic Oversized Tee',
  'prime-classic-oversized-tee',
  'The original PRIME.HOOD oversized tee. Heavyweight 240GSM cotton, dropped shoulders, boxy fit. Printed with our signature DTF print technology.',
  'PRIME.HOOD',
  'tshirts',
  'active',
  'apparel',
  1200, -- 12% GST (verify with CA for actual HSN/rate)
  '{"title": "PRIME Classic Oversized Tee | PRIME.HOOD", "description": "Heavyweight 240GSM cotton oversized tee from PRIME.HOOD"}'
) ON CONFLICT (id) DO NOTHING;

-- ── Sample variants ───────────────────────────────────────────────────────────
-- Money in PAISE: ₹999 = 99900 paise
INSERT INTO product_variants (id, product_id, sku, size, colour, fit, price_paise, compare_at_paise, weight_grams)
VALUES
  ('bbbbbbbb-0001-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-BLK-XS', 'XS', 'Black', 'Oversized', 99900, 149900, 350),
  ('bbbbbbbb-0002-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-BLK-S',  'S',  'Black', 'Oversized', 99900, 149900, 370),
  ('bbbbbbbb-0003-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-BLK-M',  'M',  'Black', 'Oversized', 99900, 149900, 390),
  ('bbbbbbbb-0004-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-BLK-L',  'L',  'Black', 'Oversized', 99900, 149900, 410),
  ('bbbbbbbb-0005-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-BLK-XL', 'XL', 'Black', 'Oversized', 99900, 149900, 430),
  ('bbbbbbbb-0001-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-WHT-S',  'S',  'White', 'Oversized', 99900, 149900, 370),
  ('bbbbbbbb-0002-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-WHT-M',  'M',  'White', 'Oversized', 99900, 149900, 390),
  ('bbbbbbbb-0003-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'PHT-001-WHT-L',  'L',  'White', 'Oversized', 99900, 149900, 410)
ON CONFLICT (sku) DO NOTHING;

-- ── Inventory balances (seed stock) ──────────────────────────────────────────
INSERT INTO inventory_balances (variant_id, location_id, on_hand, reserved, safety_stock)
VALUES
  ('bbbbbbbb-0001-0000-0000-000000000001', 'main-warehouse', 50,  0, 5),
  ('bbbbbbbb-0002-0000-0000-000000000001', 'main-warehouse', 100, 0, 5),
  ('bbbbbbbb-0003-0000-0000-000000000001', 'main-warehouse', 150, 0, 5),
  ('bbbbbbbb-0004-0000-0000-000000000001', 'main-warehouse', 100, 0, 5),
  ('bbbbbbbb-0005-0000-0000-000000000001', 'main-warehouse', 50,  0, 5),
  ('bbbbbbbb-0001-0000-0000-000000000002', 'main-warehouse', 80,  0, 5),
  ('bbbbbbbb-0002-0000-0000-000000000002', 'main-warehouse', 120, 0, 5),
  ('bbbbbbbb-0003-0000-0000-000000000002', 'main-warehouse', 80,  0, 5)
ON CONFLICT (variant_id, location_id) DO NOTHING;

-- Record initial stock receipts in movement ledger (strictly idempotent)
INSERT INTO inventory_movements (variant_id, location_id, delta, reason, reference)
SELECT ib.variant_id, ib.location_id, ib.on_hand, 'initial_stock', 'seed'
FROM inventory_balances ib
WHERE ib.location_id = 'main-warehouse'
  AND NOT EXISTS (
    SELECT 1 FROM inventory_movements m
    WHERE m.variant_id = ib.variant_id
      AND m.location_id = ib.location_id
      AND m.reason = 'initial_stock'
      AND m.reference = 'seed'
  );

-- ── Sample collection ─────────────────────────────────────────────────────────
INSERT INTO collections (id, name, slug, description, status)
VALUES (
  'cccccccc-0000-0000-0000-000000000001',
  'The Originals',
  'the-originals',
  'The founding collection. Where PRIME.HOOD began.',
  'active'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO product_collections (product_id, collection_id, sort_order)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 1)
ON CONFLICT DO NOTHING;

-- ── Sample coupon ─────────────────────────────────────────────────────────────
-- TEST COUPON: LAUNCH10 — 10% off, min order ₹500 (50000 paise)
INSERT INTO coupons (code, discount_type, discount_value, minimum_order_paise, usage_limit, per_customer_limit, valid_from)
VALUES ('LAUNCH10', 'percentage', 1000, 50000, 500, 1, NOW())
ON CONFLICT (UPPER(code)) DO NOTHING;

-- ── Sample design for scanner ─────────────────────────────────────────────────
INSERT INTO designs (id, name, design_ref, recognition_method, descriptor_version, active)
VALUES (
  'dddddddd-0000-0000-0000-000000000001',
  'PRIME Classic Logo',
  'designs/prime-classic-logo-canonical.jpg',
  'orb_homography',
  'v1',
  true
) ON CONFLICT (id) DO NOTHING;
