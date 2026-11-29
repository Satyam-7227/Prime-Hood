-- ============================================================================
-- Migration: 003_products_and_catalogue
-- Purpose: Products, variants, media, collections, reviews, wishlists
-- Sprint: 2 — Catalogue
-- ============================================================================

-- ── Collections ───────────────────────────────────────────────────────────────
CREATE TABLE collections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT,
  image_key       TEXT,
  status          product_status NOT NULL DEFAULT 'draft',
  sort_order      INT NOT NULL DEFAULT 0,
  seo             JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER collections_updated_at
  BEFORE UPDATE ON collections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Products ──────────────────────────────────────────────────────────────────
CREATE TABLE products (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT NOT NULL,
  slug                TEXT NOT NULL UNIQUE,
  description         TEXT,
  brand               TEXT DEFAULT 'PRIME.HOOD',
  category            TEXT,
  status              product_status NOT NULL DEFAULT 'draft',
  tax_category        TEXT NOT NULL DEFAULT 'apparel',
  -- Tax: GST percentage in basis points (e.g., 1200 = 12% GST)
  -- CA must confirm correct HSN code and GST rate per product category
  gst_rate_bps        INT NOT NULL DEFAULT 1200,
  seo                 JSONB,
  return_policy_ref   TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_products_status ON products(status);
-- Full-text search index
CREATE INDEX idx_products_fts ON products USING GIN(
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(brand, ''))
);

CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Product-Collection Junction ───────────────────────────────────────────────
CREATE TABLE product_collections (
  product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  collection_id   UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  sort_order      INT NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, collection_id)
);

-- ── Product Variants (SKU) ────────────────────────────────────────────────────
-- MONEY NOTE: ALL price fields in PAISE (integer). Never use floating-point rupees.
CREATE TABLE product_variants (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku                 TEXT NOT NULL UNIQUE,
  size                TEXT,
  colour              TEXT,
  fit                 TEXT,
  price_paise         BIGINT NOT NULL CHECK (price_paise > 0),
  compare_at_paise    BIGINT CHECK (compare_at_paise > 0),
  barcode             TEXT UNIQUE,
  weight_grams        INT DEFAULT 300,
  active              BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_variants_product_id ON product_variants(product_id);
CREATE INDEX idx_variants_sku ON product_variants(sku);

-- ── Product Media ─────────────────────────────────────────────────────────────
CREATE TABLE product_media (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id      UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  storage_key     TEXT NOT NULL,  -- Supabase Storage key in product-assets bucket
  alt_text        TEXT,
  sort_order      INT NOT NULL DEFAULT 0,
  media_type      TEXT NOT NULL DEFAULT 'image', -- 'image' | 'video'
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_media_product_id ON product_media(product_id);

-- ── Inventory Locations ───────────────────────────────────────────────────────
CREATE TABLE inventory_locations (
  id              TEXT PRIMARY KEY, -- e.g., 'main-warehouse', 'store-mumbai'
  name            TEXT NOT NULL,
  address         TEXT,
  active          BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO inventory_locations (id, name) VALUES ('main-warehouse', 'Main Warehouse');

-- ── Inventory Balances ────────────────────────────────────────────────────────
CREATE TABLE inventory_balances (
  variant_id      UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  location_id     TEXT NOT NULL REFERENCES inventory_locations(id),
  on_hand         INT NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved        INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  safety_stock    INT NOT NULL DEFAULT 0 CHECK (safety_stock >= 0),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (variant_id, location_id),
  -- Invariant: reserved never exceeds on_hand
  CONSTRAINT reserved_lte_on_hand CHECK (reserved <= on_hand)
);

CREATE INDEX idx_inv_balances_variant ON inventory_balances(variant_id);

-- ── Inventory Reservations ────────────────────────────────────────────────────
CREATE TABLE inventory_reservations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference       TEXT NOT NULL UNIQUE,  -- Idempotency key
  variant_id      UUID NOT NULL REFERENCES product_variants(id),
  location_id     TEXT NOT NULL REFERENCES inventory_locations(id),
  quantity        INT NOT NULL CHECK (quantity > 0),
  expires_at      TIMESTAMPTZ NOT NULL,
  state           reservation_state NOT NULL DEFAULT 'active',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reservations_reference ON inventory_reservations(reference);
CREATE INDEX idx_reservations_state ON inventory_reservations(state);
CREATE INDEX idx_reservations_expires ON inventory_reservations(expires_at) WHERE state = 'active';

-- ── Inventory Movements (Immutable Ledger) ────────────────────────────────────
CREATE TABLE inventory_movements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id      UUID NOT NULL REFERENCES product_variants(id),
  location_id     TEXT NOT NULL REFERENCES inventory_locations(id),
  delta           INT NOT NULL,  -- Positive = added, negative = removed
  reason          TEXT NOT NULL, -- 'purchase', 'sale', 'adjustment', 'return', 'reservation_release'
  reference       TEXT,
  actor_id        UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- No UPDATE or DELETE allowed — enforced by RLS policy
);

CREATE INDEX idx_movements_variant ON inventory_movements(variant_id);

-- ── Reviews ───────────────────────────────────────────────────────────────────
CREATE TABLE reviews (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  product_id      UUID NOT NULL REFERENCES products(id),
  rating          INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title           TEXT,
  body            TEXT,
  verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

-- ── Wishlists ─────────────────────────────────────────────────────────────────
CREATE TABLE wishlists (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id      UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, product_id, variant_id)
);

CREATE INDEX idx_wishlist_user ON wishlists(user_id);

-- ── RLS Policies ─────────────────────────────────────────────────────────────
-- Products: public can read active products
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_public_read" ON products
  FOR SELECT USING (status = 'active');

ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "variants_public_read" ON product_variants
  FOR SELECT USING (
    active = TRUE AND
    product_id IN (SELECT id FROM products WHERE status = 'active')
  );

ALTER TABLE product_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_public_read" ON product_media FOR SELECT USING (TRUE);

ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collections_public_read" ON collections
  FOR SELECT USING (status = 'active');

ALTER TABLE product_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "product_collections_public_read" ON product_collections
  FOR SELECT USING (
    collection_id IN (SELECT id FROM collections WHERE status = 'active')
    AND product_id IN (SELECT id FROM products WHERE status = 'active')
  );

ALTER TABLE inventory_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inv_locations_public_read" ON inventory_locations
  FOR SELECT USING (active = TRUE);

-- Inventory balances: public can read (ATS only — not full financial data)
ALTER TABLE inventory_balances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inv_balance_public_read" ON inventory_balances FOR SELECT USING (TRUE);

-- Inventory reservations: service role only (checkout holds are internal)
ALTER TABLE inventory_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inv_reservations_deny_all" ON inventory_reservations
  FOR ALL USING (FALSE);

-- Inventory movements: service role only (no customer access)
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inv_movements_deny_all" ON inventory_movements
  FOR ALL USING (FALSE); -- Only service role (admin client) can access

-- Reviews: public read approved; authenticated insert/own management
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_public_read" ON reviews
  FOR SELECT USING (moderation_status = 'approved');
CREATE POLICY "reviews_insert_own" ON reviews
  FOR INSERT WITH CHECK (user_id = current_user_id());
CREATE POLICY "reviews_update_own" ON reviews
  FOR UPDATE USING (user_id = current_user_id());

-- Wishlists: users manage their own only
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wishlist_own" ON wishlists
  FOR ALL USING (user_id = current_user_id());
