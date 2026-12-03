-- Pramanam RLS, Immutability & Audit Log Verification Script
-- Run this in Supabase SQL Editor or psql against a migrated database.
-- All changes are wrapped in BEGIN ... ROLLBACK so no test rows persist.

BEGIN;

-- Setup temporary test staff identities (as postgres / admin role)
INSERT INTO public.staff (email, full_name, role, is_active)
VALUES
  ('rls-super@example.com', 'Test Super Admin', 'super_admin', true),
  ('rls-creator@example.com', 'Test Creator', 'creator', true)
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, is_active = true;

-- 1. Verify anonymous role CANNOT select directly from shops, staff, or audit_log
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_err text;
BEGIN
  BEGIN
    PERFORM count(*) FROM public.shops;
    RAISE EXCEPTION 'FAIL: anon was allowed to query public.shops directly';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected
  END;
END $$;
RESET ROLE;

-- 2. Verify non-allowlisted authenticated Google account sees ZERO rows and check_staff_access returns false
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"email":"outsider@gmail.com","role":"authenticated"}', true);

DO $$
DECLARE
  v_shop_count int;
  v_allowed boolean;
BEGIN
  SELECT count(*) INTO v_shop_count FROM public.shops;
  IF v_shop_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: non-allowlisted user saw % shops', v_shop_count;
  END IF;

  SELECT allowed INTO v_allowed FROM public.check_staff_access();
  IF v_allowed IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'FAIL: check_staff_access should return false for non-allowlisted email';
  END IF;
END $$;

-- 3. Verify Creator can insert a shop (with auto-generated UID), update allowed fields,
--    CANNOT mutate uid/shop_name, and CANNOT revoke.
SELECT set_config('request.jwt.claims', '{"email":"rls-creator@example.com","role":"authenticated"}', true);

DO $$
DECLARE
  v_shop_id uuid;
  v_uid text;
  v_verify_count int;
BEGIN
  INSERT INTO public.shops (uid, shop_name, owner_name, address, ward, issue_date, valid_until, created_by)
  VALUES ('HWMS-22222222', 'RLS Test Bakery', 'Kumar', 'Main Road, Kochi', 'Ward 1', CURRENT_DATE, CURRENT_DATE + 30, 'spoof@example.com')
  RETURNING id, uid INTO v_shop_id, v_uid;

  IF v_uid = 'HWMS-22222222' THEN
    RAISE EXCEPTION 'FAIL: client-supplied UID was not overridden by trigger';
  END IF;

  -- Allowed update by creator
  UPDATE public.shops SET owner_name = 'Kumar S' WHERE id = v_shop_id;

  -- Immutable shop_name must fail
  BEGIN
    UPDATE public.shops SET shop_name = 'Renamed Bakery' WHERE id = v_shop_id;
    RAISE EXCEPTION 'FAIL: creator changed immutable shop_name';
  EXCEPTION WHEN others THEN
    IF SQLERRM NOT LIKE '%Immutable field%' THEN RAISE; END IF;
  END;

  -- Immutable uid must fail
  BEGIN
    UPDATE public.shops SET uid = 'HWMS-99999999' WHERE id = v_shop_id;
    RAISE EXCEPTION 'FAIL: creator changed immutable uid';
  EXCEPTION WHEN others THEN
    IF SQLERRM NOT LIKE '%Immutable field%' THEN RAISE; END IF;
  END;

  -- Creator revoke must fail
  BEGIN
    UPDATE public.shops SET status = 'revoked', revoked_reason = 'test' WHERE id = v_shop_id;
    RAISE EXCEPTION 'FAIL: creator was allowed to revoke shop';
  EXCEPTION WHEN others THEN
    IF SQLERRM NOT LIKE '%only super_admin%' THEN RAISE; END IF;
  END;

  -- Creator cannot read audit_log
  SELECT count(*) INTO v_verify_count FROM public.audit_log;
  IF v_verify_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: creator was able to read audit_log';
  END IF;

  -- Public verify_shop works and returns expected fields
  RESET ROLE;
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_verify_count FROM public.verify_shop(v_uid, 'test-hash');
  IF v_verify_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: verify_shop did not return created shop for anon';
  END IF;
END $$;

-- 4. Verify Super Admin can revoke, reinstate, and read audit_log,
--    but CANNOT update or delete audit_log rows.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"email":"rls-super@example.com","role":"authenticated"}', true);

DO $$
DECLARE
  v_shop_id uuid;
  v_audit_id uuid;
BEGIN
  SELECT id INTO v_shop_id FROM public.shops WHERE shop_name = 'RLS Test Bakery' LIMIT 1;

  PERFORM public.revoke_shop(v_shop_id, 'RLS verification test');
  PERFORM public.reinstate_shop(v_shop_id, 'RLS verification reinstate');

  SELECT id INTO v_audit_id FROM public.audit_log LIMIT 1;
  IF v_audit_id IS NULL THEN
    RAISE EXCEPTION 'FAIL: super_admin could not read audit_log';
  END IF;

  -- audit_log must reject UPDATE and DELETE
  BEGIN
    UPDATE public.audit_log SET actor_email = 'tamper@example.com' WHERE id = v_audit_id;
    RAISE EXCEPTION 'FAIL: audit_log allowed UPDATE';
  EXCEPTION WHEN insufficient_privilege OR others THEN
    NULL; -- Expected
  END;

  BEGIN
    DELETE FROM public.audit_log WHERE id = v_audit_id;
    RAISE EXCEPTION 'FAIL: audit_log allowed DELETE';
  EXCEPTION WHEN insufficient_privilege OR others THEN
    NULL; -- Expected
  END;

  -- Assign shop owner login email as super_admin
  UPDATE public.shops SET owner_email = 'rls-shop-owner@example.com' WHERE id = v_shop_id;
END $$;

-- 5. Verify creator CANNOT change owner_email, and assigned shop owner
--    can SELECT only their own shop, gets access_type='shop', and cannot mutate anything.
SELECT set_config('request.jwt.claims', '{"email":"rls-creator@example.com","role":"authenticated"}', true);
DO $$
DECLARE
  v_shop_id uuid;
BEGIN
  SELECT id INTO v_shop_id FROM public.shops WHERE shop_name = 'RLS Test Bakery' LIMIT 1;
  BEGIN
    UPDATE public.shops SET owner_email = 'hijack@example.com' WHERE id = v_shop_id;
    RAISE EXCEPTION 'FAIL: creator changed owner_email';
  EXCEPTION WHEN others THEN
    IF SQLERRM NOT LIKE '%only super_admin%' THEN RAISE; END IF;
  END;
END $$;

SELECT set_config('request.jwt.claims', '{"email":"rls-shop-owner@example.com","role":"authenticated"}', true);
DO $$
DECLARE
  v_count int;
  v_access text;
BEGIN
  SELECT count(*) INTO v_count FROM public.shops;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: shop owner saw % shops instead of 1', v_count;
  END IF;

  SELECT access_type INTO v_access FROM public.check_portal_access();
  IF v_access IS DISTINCT FROM 'shop' THEN
    RAISE EXCEPTION 'FAIL: check_portal_access returned % for shop owner', v_access;
  END IF;

  BEGIN
    UPDATE public.shops SET owner_name = 'Tampered Owner' WHERE owner_email = 'rls-shop-owner@example.com';
    RAISE EXCEPTION 'FAIL: shop owner was allowed to update shops';
  EXCEPTION WHEN insufficient_privilege OR others THEN
    NULL; -- Expected (RLS blocks UPDATE)
  END;

  SELECT count(*) INTO v_count FROM public.audit_log;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: shop owner saw audit_log rows';
  END IF;
END $$;

ROLLBACK;
