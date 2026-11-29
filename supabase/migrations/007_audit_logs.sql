-- ============================================================================
-- Migration: 007_audit_logs
-- Purpose: Immutable audit trail for all admin and privileged actions
-- Sprint: 1 — Foundation (must be deployed early)
-- RULE: Audit logs are INSERT-only. No UPDATE or DELETE ever.
-- ============================================================================

CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        UUID REFERENCES users(id),
  actor_role      user_role,
  action          TEXT NOT NULL,
  entity          TEXT NOT NULL,
  entity_id       UUID,
  before_summary  JSONB,
  after_summary   JSONB,
  ip              TEXT,
  user_agent      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_entity ON audit_logs(entity, entity_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ── RLS: Audit logs are service-role only (admin reads via admin client) ──────
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit_deny_all" ON audit_logs FOR ALL USING (FALSE);
-- Service role (admin client) bypasses RLS

-- ── Prevent any UPDATE or DELETE on audit_logs ────────────────────────────────
CREATE OR REPLACE RULE no_update_audit AS ON UPDATE TO audit_logs DO INSTEAD NOTHING;
CREATE OR REPLACE RULE no_delete_audit AS ON DELETE TO audit_logs DO INSTEAD NOTHING;
