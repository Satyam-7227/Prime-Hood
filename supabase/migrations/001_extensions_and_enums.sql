-- ============================================================================
-- Migration: 001_extensions_and_enums
-- Purpose: Enable required PostgreSQL extensions and define all enum types
-- Sprint: 1 — Foundation
-- ============================================================================

-- ── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";      -- UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";       -- Cryptographic functions
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- Trigram similarity for fuzzy search
CREATE EXTENSION IF NOT EXISTS "unaccent";       -- Remove accents for search

-- ── Enum Types ────────────────────────────────────────────────────────────────
CREATE TYPE user_status AS ENUM ('active', 'suspended', 'deleted');

CREATE TYPE user_role AS ENUM (
  'owner', 'admin', 'inventory', 'fulfilment',
  'support', 'content', 'finance', 'analyst'
);

CREATE TYPE product_status AS ENUM ('draft', 'active', 'archived');

CREATE TYPE order_status AS ENUM (
  'pending_payment', 'paid', 'processing', 'fulfilled',
  'cancelled', 'refunded', 'partially_refunded', 'failed', 'expired'
);

CREATE TYPE payment_status AS ENUM (
  'created', 'authorized', 'captured', 'failed',
  'refunded', 'partially_refunded', 'expired', 'cancelled'
);

CREATE TYPE shipment_status AS ENUM (
  'not_fulfilled', 'processing', 'packed', 'shipped', 'in_transit',
  'out_for_delivery', 'delivered', 'ndr', 'return_initiated', 'returned', 'cancelled'
);

CREATE TYPE reservation_state AS ENUM ('active', 'consumed', 'expired', 'released');

CREATE TYPE story_visibility AS ENUM ('private', 'unlisted', 'public');

CREATE TYPE discount_type AS ENUM ('fixed_paise', 'percentage');

CREATE TYPE return_state AS ENUM (
  'requested', 'approved', 'rejected', 'in_transit',
  'received', 'inspected', 'resolved'
);

CREATE TYPE return_resolution AS ENUM ('refund', 'exchange', 'store_credit');

CREATE TYPE payment_event_state AS ENUM ('pending', 'processed', 'failed', 'skipped');

CREATE TYPE claim_status AS ENUM ('unclaimed', 'claimed', 'transferred');
