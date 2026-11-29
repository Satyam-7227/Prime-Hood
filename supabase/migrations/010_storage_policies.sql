-- ============================================================================
-- Migration: 010_storage_policies
-- Purpose: Configure minimum-privilege Storage RLS policies on storage.objects
--          for `product-assets` (public read, authorized staff write) and
--          `customer-memories` (private owner-scoped read/insert/delete)
-- Sprint: 1 — Foundation Security Hardening (Post-Bucket Creation)
-- Compatibility: PostgreSQL 17.12 / Supabase Storage
--
-- IMPORTANT NOTES:
-- 1. `storage.objects` is owned by `supabase_storage_admin` and already has RLS
--    enabled on Supabase Cloud. Do NOT add `ALTER TABLE storage.objects ...`.
-- 2. Storage `owner_id` stores Supabase Auth user ID (`auth.uid()::text`), NOT
--    `public.users.id` (`public.current_user_id()`). Server-created signed upload
--    URLs (`service_role`) leave `owner_id` NULL, so customer ownership combines
--    strict first-folder matching `<auth_uid>/<category>/<random_filename>` with
--    `(owner_id IS NULL OR owner_id = (SELECT auth.uid()::text))`.
-- 3. `customer-memories` intentionally omits client `UPDATE` and `anon`
--    policies: uploads must use randomized filenames (`upsert: false`), and
--    shared/unlisted story viewing or admin moderation must go through
--    server-authorized short-lived signed URLs (`createAdminClient()`).
-- ============================================================================

-- ── 1. product-assets (Public CDN/catalogue read; active staff write) ─────────
DROP POLICY IF EXISTS "product_assets_public_read" ON storage.objects;
CREATE POLICY "product_assets_public_read"
ON storage.objects
FOR SELECT
USING (bucket_id = 'product-assets');

-- Only active owner (AAL2), admin (AAL2), or content staff may upload product assets.
-- Relies on 009_security_hardening which revokes user_roles writes and users.status updates.
DROP POLICY IF EXISTS "product_assets_staff_insert" ON storage.objects;
CREATE POLICY "product_assets_staff_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'product-assets'
  AND COALESCE(storage.filename(name), '') <> ''
  AND NOT ('..' = ANY(string_to_array(name, '/')))
  AND EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
      AND (
        ur.role = 'content'
        OR (
          ur.role IN ('owner', 'admin')
          AND COALESCE((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'
        )
      )
  )
);

DROP POLICY IF EXISTS "product_assets_staff_update" ON storage.objects;
CREATE POLICY "product_assets_staff_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'product-assets'
  AND EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
      AND (
        ur.role = 'content'
        OR (
          ur.role IN ('owner', 'admin')
          AND COALESCE((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'
        )
      )
  )
)
WITH CHECK (
  bucket_id = 'product-assets'
  AND COALESCE(storage.filename(name), '') <> ''
  AND NOT ('..' = ANY(string_to_array(name, '/')))
  AND EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
      AND (
        ur.role = 'content'
        OR (
          ur.role IN ('owner', 'admin')
          AND COALESCE((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'
        )
      )
  )
);

DROP POLICY IF EXISTS "product_assets_staff_delete" ON storage.objects;
CREATE POLICY "product_assets_staff_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'product-assets'
  AND EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id = u.id
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
      AND (
        ur.role = 'content'
        OR (
          ur.role IN ('owner', 'admin')
          AND COALESCE((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'
        )
      )
  )
);

-- ── 2. customer-memories (Private; owner-scoped by <auth_uid>/<category>/...) ─
DROP POLICY IF EXISTS "customer_memories_select_own" ON storage.objects;
CREATE POLICY "customer_memories_select_own"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'customer-memories'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  AND (owner_id IS NULL OR owner_id = (SELECT auth.uid()::text))
);

DROP POLICY IF EXISTS "customer_memories_insert_own" ON storage.objects;
CREATE POLICY "customer_memories_insert_own"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'customer-memories'
  AND (owner_id IS NULL OR owner_id = (SELECT auth.uid()::text))
  AND array_length(storage.foldername(name), 1) >= 2
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  AND COALESCE((storage.foldername(name))[2], '') <> ''
  AND COALESCE(storage.filename(name), '') <> ''
  AND NOT ('..' = ANY(string_to_array(name, '/')))
  AND EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
  )
);

DROP POLICY IF EXISTS "customer_memories_delete_own" ON storage.objects;
CREATE POLICY "customer_memories_delete_own"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'customer-memories'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  AND (owner_id IS NULL OR owner_id = (SELECT auth.uid()::text))
  AND EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.auth_user_id = (SELECT auth.uid())
      AND u.status = 'active'
  )
);
