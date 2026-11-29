-- ============================================================================
-- Security Test Suite: Supabase Storage RLS Policies (010_storage_policies.sql)
-- Execute against a local/ephemeral PostgreSQL database initialized with
-- storage schema + migrations 001..010 (NEVER against production).
-- ============================================================================

DO $$
DECLARE
  v_cust_a_auth UUID := 'aaaaaaaa-1111-1111-1111-111111111111';
  v_cust_b_auth UUID := 'bbbbbbbb-2222-2222-2222-222222222222';
  v_susp_auth   UUID := 'cccccccc-3333-3333-3333-333333333333';
  v_inv_auth    UUID := 'dddddddd-4444-4444-4444-444444444444';
  v_cnt_auth    UUID := 'eeeeeeee-5555-5555-5555-555555555555';
  v_adm_auth    UUID := 'ffffffff-6666-6666-6666-666666666666';
  v_own_auth    UUID := '99999999-7777-7777-7777-777777777777';

  v_cust_a_id   UUID;
  v_cust_b_id   UUID;
  v_susp_id     UUID;
  v_inv_id      UUID;
  v_cnt_id      UUID;
  v_adm_id      UUID;
  v_own_id      UUID;

  v_cnt         INT;
  v_rows        INT;
  v_a_direct    TEXT := 'aaaaaaaa-1111-1111-1111-111111111111/stories/mem-direct-1.jpg';
  v_a_signed    TEXT := 'aaaaaaaa-1111-1111-1111-111111111111/stories/mem-signed-2.jpg';
  v_b_file      TEXT := 'bbbbbbbb-2222-2222-2222-222222222222/returns/ev-b-1.jpg';
  v_prod_seed   TEXT := 'products/tee-01/hero.webp';
  v_prod_cnt    TEXT := 'products/tee-02/content-upload.webp';
  v_prod_adm    TEXT := 'products/tee-03/admin-upload.webp';
  v_prod_own    TEXT := 'collections/originals/owner-cover.webp';
BEGIN
  -- ── Fixture setup ──────────────────────────────────────────────────────────
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    (v_cust_a_auth, 'cust-a@example.com', '{"name":"Customer A"}'),
    (v_cust_b_auth, 'cust-b@example.com', '{"name":"Customer B"}'),
    (v_susp_auth,   'susp@example.com',   '{"name":"Suspended User"}'),
    (v_inv_auth,    'inv@example.com',    '{"name":"Inventory Staff"}'),
    (v_cnt_auth,    'cnt@example.com',    '{"name":"Content Staff"}'),
    (v_adm_auth,    'adm@example.com',    '{"name":"Admin Staff"}'),
    (v_own_auth,    'own@example.com',    '{"name":"Owner Staff"}');

  SELECT id INTO v_cust_a_id FROM public.users WHERE auth_user_id = v_cust_a_auth;
  SELECT id INTO v_cust_b_id FROM public.users WHERE auth_user_id = v_cust_b_auth;
  SELECT id INTO v_susp_id   FROM public.users WHERE auth_user_id = v_susp_auth;
  SELECT id INTO v_inv_id    FROM public.users WHERE auth_user_id = v_inv_auth;
  SELECT id INTO v_cnt_id    FROM public.users WHERE auth_user_id = v_cnt_auth;
  SELECT id INTO v_adm_id    FROM public.users WHERE auth_user_id = v_adm_auth;
  SELECT id INTO v_own_id    FROM public.users WHERE auth_user_id = v_own_auth;

  UPDATE public.users SET status = 'suspended' WHERE id = v_susp_id;

  INSERT INTO public.user_roles (user_id, role, assigned_by) VALUES
    (v_inv_id,  'inventory', v_own_id),
    (v_cnt_id,  'content',   v_own_id),
    (v_adm_id,  'admin',     v_own_id),
    (v_own_id,  'owner',     v_own_id);

  -- Pre-seed objects (simulating service_role signed upload owner_id IS NULL, Customer B object, and initial product asset)
  INSERT INTO storage.objects (bucket_id, name, owner, owner_id) VALUES
    ('customer-memories', v_a_signed, NULL, NULL),
    ('customer-memories', v_b_file,   v_cust_b_auth, v_cust_b_auth::TEXT),
    ('product-assets',    v_prod_seed, NULL, NULL);

  -- ── 1. Public visitors (anon) ──────────────────────────────────────────────
  PERFORM set_config('request.jwt.claim.sub', '', TRUE);
  PERFORM set_config('request.jwt.claim', '', TRUE);
  SET LOCAL ROLE anon;

  IF NOT row_security_active('storage.objects') THEN
    RAISE EXCEPTION 'HARNESS FAIL: RLS is not active on storage.objects';
  END IF;

  -- Public visitors CAN read product-assets
  SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'product-assets';
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FUNCTIONAL FAIL: anon visitor cannot read product-assets (cnt=%)', v_cnt;
  END IF;

  -- Anonymous users CANNOT read customer-memories
  SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'customer-memories';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: anon visitor can read customer-memories (cnt=%)', v_cnt;
  END IF;

  -- Anonymous users CANNOT upload/update/delete in either bucket
  BEGIN
    INSERT INTO storage.objects (bucket_id, name) VALUES ('customer-memories', v_cust_a_auth::TEXT || '/stories/anon.jpg');
    RAISE EXCEPTION 'SECURITY FAIL: anon uploaded to customer-memories';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name) VALUES ('product-assets', 'products/anon.jpg');
    RAISE EXCEPTION 'SECURITY FAIL: anon uploaded to product-assets';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE storage.objects SET name = 'products/tampered.jpg' WHERE bucket_id = 'product-assets' AND name = v_prod_seed;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: anon updated product-assets'; END IF;

  DELETE FROM storage.objects WHERE bucket_id = 'product-assets' AND name = v_prod_seed;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: anon deleted product-assets'; END IF;

  -- ── 2. Customer A ownership, folder isolation, no overwrite, and anti-escalation
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_cust_a_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_cust_a_auth, 'role', 'authenticated', 'aal', 'aal1')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  -- Customer A CAN upload into own <auth_uid>/<category>/<filename>
  INSERT INTO storage.objects (bucket_id, name, owner, owner_id)
  VALUES ('customer-memories', v_a_direct, v_cust_a_auth, v_cust_a_auth::TEXT);

  -- Customer A CAN read BOTH own direct upload (owner_id set) and own signed upload (owner_id NULL)
  SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'customer-memories';
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FUNCTIONAL/SECURITY FAIL: Customer A expected exactly 2 own customer-memories rows, got %', v_cnt;
  END IF;

  -- Customer A CANNOT see Customer B's file
  SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'customer-memories' AND name = v_b_file;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: Customer A can read Customer B file';
  END IF;

  -- Customer A CANNOT upload into Customer B's folder
  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id)
    VALUES ('customer-memories', v_cust_b_auth::TEXT || '/stories/intrude.jpg', v_cust_a_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: Customer A uploaded into Customer B folder';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Customer A CANNOT upload without <category> segment or with '..' traversal
  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id)
    VALUES ('customer-memories', v_cust_a_auth::TEXT || '/no-category.jpg', v_cust_a_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: Customer A uploaded without category segment';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id)
    VALUES ('customer-memories', v_cust_a_auth::TEXT || '/stories/../escape.jpg', v_cust_a_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: Customer A uploaded traversal path';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Customer A CANNOT overwrite or delete Customer B's files, and cannot client-UPDATE even own customer-memories
  UPDATE storage.objects SET updated_at = NOW() WHERE bucket_id = 'customer-memories' AND name = v_b_file;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: Customer A overwrote Customer B file'; END IF;

  UPDATE storage.objects SET updated_at = NOW() WHERE bucket_id = 'customer-memories' AND name = v_a_direct;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: client UPDATE allowed on customer-memories'; END IF;

  DELETE FROM storage.objects WHERE bucket_id = 'customer-memories' AND name = v_b_file;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: Customer A deleted Customer B file'; END IF;

  -- Customer A CANNOT modify product-assets or self-escalate role
  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', 'products/cust-hack.jpg', v_cust_a_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: customer uploaded to product-assets';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (v_cust_a_id, 'content');
    RAISE EXCEPTION 'SECURITY FAIL: customer self-assigned content role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Customer A CAN delete both own direct upload and own signed upload
  DELETE FROM storage.objects WHERE bucket_id = 'customer-memories' AND name = v_a_direct;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: Customer A could not delete own direct upload'; END IF;

  DELETE FROM storage.objects WHERE bucket_id = 'customer-memories' AND name = v_a_signed;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: Customer A could not delete own signed upload'; END IF;

  -- ── 3. Suspended / inactive user blocked ───────────────────────────────────
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_susp_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_susp_auth, 'role', 'authenticated', 'aal', 'aal1')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id)
    VALUES ('customer-memories', v_susp_auth::TEXT || '/stories/susp.jpg', v_susp_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: suspended user uploaded to customer-memories';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Suspended user also cannot reactivate themselves to upload
  BEGIN
    UPDATE public.users SET status = 'active' WHERE auth_user_id = v_susp_auth;
    RAISE EXCEPTION 'SECURITY FAIL: suspended user updated status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- ── 4. Inventory staff blocked from product-assets modifications ───────────
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_inv_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_inv_auth, 'role', 'authenticated', 'aal', 'aal2')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', 'products/inv-hack.jpg', v_inv_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: inventory staff uploaded product asset';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE storage.objects SET updated_at = NOW() WHERE bucket_id = 'product-assets' AND name = v_prod_seed;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: inventory staff updated product asset'; END IF;

  DELETE FROM storage.objects WHERE bucket_id = 'product-assets' AND name = v_prod_seed;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: inventory staff deleted product asset'; END IF;

  -- ── 5. Privileged MFA check: owner/admin at AAL1 blocked, AAL2 allowed ────
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_adm_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_adm_auth, 'role', 'authenticated', 'aal', 'aal1')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', v_prod_adm, v_adm_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: admin without AAL2 MFA uploaded product asset';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Admin with AAL2 CAN insert, update, and delete product-assets
  RESET ROLE;
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_adm_auth, 'role', 'authenticated', 'aal', 'aal2')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', v_prod_adm, v_adm_auth::TEXT);
  UPDATE storage.objects SET metadata = '{"cacheControl":"3600"}'::jsonb WHERE bucket_id = 'product-assets' AND name = v_prod_adm;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: admin AAL2 failed to update product asset'; END IF;
  DELETE FROM storage.objects WHERE bucket_id = 'product-assets' AND name = v_prod_adm;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: admin AAL2 failed to delete product asset'; END IF;

  -- Owner with AAL2 CAN manage product-assets
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_own_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_own_auth, 'role', 'authenticated', 'aal', 'aal2')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', v_prod_own, v_own_auth::TEXT);
  DELETE FROM storage.objects WHERE bucket_id = 'product-assets' AND name = v_prod_own;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: owner AAL2 failed to delete product asset'; END IF;

  -- Active content staff (AAL1) CAN manage product-assets
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', v_cnt_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_cnt_auth, 'role', 'authenticated', 'aal', 'aal1')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', v_prod_cnt, v_cnt_auth::TEXT);
  UPDATE storage.objects SET metadata = '{"alt":"front"}'::jsonb WHERE bucket_id = 'product-assets' AND name = v_prod_cnt;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: content staff failed to update product asset'; END IF;
  DELETE FROM storage.objects WHERE bucket_id = 'product-assets' AND name = v_prod_cnt;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION 'FUNCTIONAL FAIL: content staff failed to delete product asset'; END IF;

  -- Cross-bucket move blocked even for authorized content staff
  BEGIN
    UPDATE storage.objects SET bucket_id = 'customer-memories' WHERE bucket_id = 'product-assets' AND name = v_prod_seed;
    RAISE EXCEPTION 'SECURITY FAIL: content staff moved object across buckets';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- ── 6. Suspended content staff loses product-assets write access ───────────
  RESET ROLE;
  UPDATE public.users SET status = 'suspended' WHERE id = v_cnt_id;
  PERFORM set_config('request.jwt.claim.sub', v_cnt_auth::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim', json_build_object('sub', v_cnt_auth, 'role', 'authenticated', 'aal', 'aal1')::TEXT, TRUE);
  SET LOCAL ROLE authenticated;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('product-assets', 'products/susp-cnt.jpg', v_cnt_auth::TEXT);
    RAISE EXCEPTION 'SECURITY FAIL: suspended content staff uploaded product asset';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  RESET ROLE;
  RAISE NOTICE 'ALL STORAGE RLS SECURITY TESTS PASSED!';
END
$$;
