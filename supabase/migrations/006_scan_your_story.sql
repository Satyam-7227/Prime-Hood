-- ============================================================================
-- Migration: 006_scan_your_story
-- Purpose: Design registry, physical items, stories, media
-- Sprint: 7 — SCAN YOUR STORY
-- PRIVACY: Stories are PRIVATE by default. Never expose without authorization.
-- ============================================================================

-- ── Designs (Artwork Registry) ────────────────────────────────────────────────
CREATE TABLE designs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT NOT NULL,
  design_ref          TEXT NOT NULL,  -- Storage key for canonical artwork image
  recognition_method  TEXT NOT NULL DEFAULT 'orb_homography',
  descriptor_version  TEXT NOT NULL DEFAULT 'v1',
  active              BOOLEAN NOT NULL DEFAULT TRUE,
  created_by          UUID REFERENCES users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Artwork Feature Descriptors (for server-side ORB matching) ───────────────
CREATE TABLE design_descriptors (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id       UUID NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
  descriptor_data BYTEA NOT NULL,  -- Serialized ORB descriptors
  keypoints_data  BYTEA NOT NULL,  -- Serialized keypoints
  image_width     INT NOT NULL,
  image_height    INT NOT NULL,
  version         TEXT NOT NULL DEFAULT 'v1',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_descriptors_design ON design_descriptors(design_id);

-- ── Physical Items (Individual Item Identity) ─────────────────────────────────
-- Each shirt has a UNIQUE visual signature/marker — not just a design match.
-- This is required to distinguish two identical shirts and assign the correct owner's story.
CREATE TABLE physical_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id           UUID NOT NULL REFERENCES designs(id),
  visual_signature_id TEXT NOT NULL UNIQUE,  -- Unique per-item marker ID
  owner_id            UUID REFERENCES users(id),
  claim_status        claim_status NOT NULL DEFAULT 'unclaimed',
  order_item_id       UUID REFERENCES order_items(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_physical_items_design ON physical_items(design_id);
CREATE INDEX idx_physical_items_owner ON physical_items(owner_id);
CREATE INDEX idx_physical_items_signature ON physical_items(visual_signature_id);

-- ── Stories / Memories ────────────────────────────────────────────────────────
-- PRIVACY RULES:
-- - private: only owner can access (requires auth + ownership check)
-- - unlisted: anyone with share_token can access (token must be unguessable)
-- - public: anyone can access
-- Scanner match alone is NOT authorization to access a story.
CREATE TABLE stories (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  physical_item_id    UUID NOT NULL UNIQUE REFERENCES physical_items(id),
  owner_id            UUID NOT NULL REFERENCES users(id),
  visibility          story_visibility NOT NULL DEFAULT 'private',
  content             TEXT,
  media_keys          TEXT[],  -- Private storage keys in customer-memories bucket
  share_token         TEXT UNIQUE,  -- Unguessable token for unlisted/public stories
  deleted             BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at          TIMESTAMPTZ,
  moderation_state    TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_state IN ('pending', 'approved', 'removed')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stories_owner ON stories(owner_id);
CREATE INDEX idx_stories_share_token ON stories(share_token) WHERE share_token IS NOT NULL;

CREATE TRIGGER stories_updated_at
  BEFORE UPDATE ON stories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Story Reports ─────────────────────────────────────────────────────────────
CREATE TABLE story_reports (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id        UUID NOT NULL REFERENCES stories(id),
  reporter_id     UUID REFERENCES users(id),
  reason          TEXT NOT NULL,
  details         TEXT,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── RLS Policies ─────────────────────────────────────────────────────────────
-- Designs: public read
ALTER TABLE designs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "designs_public_read" ON designs FOR SELECT USING (active = TRUE);

-- Design descriptors: service role only (never expose raw descriptor data)
ALTER TABLE design_descriptors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "descriptors_deny" ON design_descriptors FOR ALL USING (FALSE);

-- Physical items: users see their own items
ALTER TABLE physical_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "physical_items_own" ON physical_items
  FOR SELECT USING (owner_id = current_user_id());

-- Stories: STRICT privacy enforcement
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;

-- Public stories: anyone can read
CREATE POLICY "stories_public_read" ON stories
  FOR SELECT USING (
    visibility = 'public'
    AND deleted = FALSE
    AND moderation_state = 'approved'
  );

-- Unlisted stories: NEVER allow broad SELECT via anon PostgREST (prevents listing
-- share_tokens or reading unlisted stories without knowing the exact token).
-- Unlisted lookup MUST go through server route / admin client or this exact RPC.
CREATE OR REPLACE FUNCTION get_story_by_share_token(p_token TEXT)
RETURNS SETOF stories
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM stories
  WHERE share_token = p_token
    AND visibility IN ('unlisted', 'public')
    AND deleted = FALSE
    AND moderation_state = 'approved'
  LIMIT 1;
$$;

-- Story reports: users can report stories and view their own reports; admins via service role
ALTER TABLE story_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "story_reports_insert_own" ON story_reports
  FOR INSERT WITH CHECK (reporter_id IS NULL OR reporter_id = current_user_id());
CREATE POLICY "story_reports_select_own" ON story_reports
  FOR SELECT USING (reporter_id = current_user_id());

-- Private stories: owner only
CREATE POLICY "stories_private_own" ON stories
  FOR SELECT USING (
    owner_id = current_user_id()
  );

-- Write access: owners manage their own stories
CREATE POLICY "stories_insert_own" ON stories
  FOR INSERT WITH CHECK (owner_id = current_user_id());

CREATE POLICY "stories_update_own" ON stories
  FOR UPDATE USING (owner_id = current_user_id());

CREATE POLICY "stories_delete_own" ON stories
  FOR DELETE USING (owner_id = current_user_id());
