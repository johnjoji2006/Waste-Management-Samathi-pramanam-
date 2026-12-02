-- Phase 1: RLS policies, security helper functions, UID generator, and RPCs

-- 1. Cryptographically random, unambiguous UID generator: HWMS-XXXXXXXX
-- Alphabet excludes 0, O, 1, I, L (31 unambiguous uppercase alphanumeric chars).
CREATE OR REPLACE FUNCTION public.generate_shop_uid()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_alphabet CONSTANT text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_alphabet_len CONSTANT integer := 31;
  v_limit CONSTANT integer := 248; -- 31 * 8 = 248 (rejection sampling avoids modulo bias)
  v_bytes bytea;
  v_byte integer;
  v_idx integer;
  v_code text;
  v_candidate text;
  v_attempt integer := 0;
BEGIN
  LOOP
    v_attempt := v_attempt + 1;
    IF v_attempt > 25 THEN
      RAISE EXCEPTION 'Unable to generate unique shop UID after 25 attempts';
    END IF;

    v_code := '';
    WHILE length(v_code) < 8 LOOP
      v_bytes := gen_random_bytes(16);
      FOR v_idx IN 0..15 LOOP
        EXIT WHEN length(v_code) >= 8;
        v_byte := get_byte(v_bytes, v_idx);
        IF v_byte < v_limit THEN
          v_code := v_code || substr(v_alphabet, (v_byte % v_alphabet_len) + 1, 1);
        END IF;
      END LOOP;
    END LOOP;

    v_candidate := 'HWMS-' || v_code;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.shops WHERE uid = v_candidate);
  END LOOP;

  RETURN v_candidate;
END;
$$;

-- 2. RLS helper functions (checking allowlist AND is_active)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.email = lower(trim(coalesce(auth.jwt()->>'email', '')))
      AND s.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.email = lower(trim(coalesce(auth.jwt()->>'email', '')))
      AND s.is_active = true
      AND s.role = 'super_admin'::public.staff_role
  );
$$;

-- 3. Enable RLS on all tables
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_events ENABLE ROW LEVEL SECURITY;

-- Restrict direct privileges
REVOKE ALL ON public.staff FROM anon;
REVOKE ALL ON public.shops FROM anon;
REVOKE ALL ON public.audit_log FROM anon;
REVOKE ALL ON public.scan_events FROM anon;
REVOKE DELETE ON public.shops FROM authenticated;
REVOKE UPDATE, DELETE ON public.audit_log FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.scan_events FROM authenticated;

GRANT SELECT ON public.shops_with_status TO authenticated;

-- 4. RLS Policies: staff
CREATE POLICY staff_select_self_or_admin
ON public.staff
FOR SELECT
TO authenticated
USING (
  public.is_super_admin()
  OR (
    is_active = true
    AND email = lower(trim(coalesce(auth.jwt()->>'email', '')))
  )
);

CREATE POLICY staff_insert_admin_only
ON public.staff
FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin());

CREATE POLICY staff_update_admin_only
ON public.staff
FOR UPDATE
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

CREATE POLICY staff_delete_admin_only
ON public.staff
FOR DELETE
TO authenticated
USING (public.is_super_admin());

-- 5. RLS Policies: shops (NO anon access; allowlisted active staff only)
CREATE POLICY shops_select_staff_only
ON public.shops
FOR SELECT
TO authenticated
USING (public.is_staff());

CREATE POLICY shops_insert_staff_only
ON public.shops
FOR INSERT
TO authenticated
WITH CHECK (public.is_staff());

CREATE POLICY shops_update_staff_only
ON public.shops
FOR UPDATE
TO authenticated
USING (public.is_staff())
WITH CHECK (public.is_staff());

-- 6. RLS Policies: audit_log (INSERT-ONLY; SELECT for super_admin only)
CREATE POLICY audit_log_select_admin_only
ON public.audit_log
FOR SELECT
TO authenticated
USING (public.is_super_admin());

CREATE POLICY audit_log_insert_staff_only
ON public.audit_log
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff()
  AND actor_email = lower(trim(coalesce(auth.jwt()->>'email', '')))
);

-- 7. RLS Policies: scan_events (SELECT for super_admin only; written only by verify_shop)
CREATE POLICY scan_events_select_admin_only
ON public.scan_events
FOR SELECT
TO authenticated
USING (public.is_super_admin());

-- 8. Public verification RPC (no direct SELECT on shops for anon)
CREATE OR REPLACE FUNCTION public.verify_shop(
  p_uid text,
  p_visitor_hash text DEFAULT NULL
)
RETURNS TABLE (
  uid text,
  shop_name text,
  owner_name text,
  address text,
  ward text,
  issue_date date,
  valid_until date,
  computed_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_uid text;
  v_shop public.shops%ROWTYPE;
BEGIN
  v_clean_uid := upper(trim(coalesce(p_uid, '')));

  -- Strict format validation before any query
  IF v_clean_uid !~ '^HWMS-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$' THEN
    RETURN;
  END IF;

  SELECT *
  INTO v_shop
  FROM public.shops s
  WHERE s.uid = v_clean_uid;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Mark transaction-local context only for this scan counter update, then reset immediately
  PERFORM set_config('app.internal_verify', '1', true);

  UPDATE public.shops
  SET
    scan_count = scan_count + 1,
    last_scanned_at = now()
  WHERE id = v_shop.id;

  PERFORM set_config('app.internal_verify', '0', true);

  INSERT INTO public.scan_events (uid, visitor_hash)
  VALUES (v_shop.uid, left(nullif(trim(p_visitor_hash), ''), 64));

  RETURN QUERY
  SELECT
    v_shop.uid,
    v_shop.shop_name,
    v_shop.owner_name,
    v_shop.address,
    v_shop.ward,
    v_shop.issue_date,
    v_shop.valid_until,
    public.compute_shop_status(v_shop.status, v_shop.valid_until);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_shop(text, text) TO anon, authenticated;

-- 9. Staff allowlist verification & denied-login auditing RPC
CREATE OR REPLACE FUNCTION public.check_staff_access()
RETURNS TABLE (
  allowed boolean,
  role text,
  full_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_staff public.staff%ROWTYPE;
BEGIN
  v_email := lower(trim(coalesce(auth.jwt()->>'email', '')));

  IF v_email = '' THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT *
  INTO v_staff
  FROM public.staff s
  WHERE s.email = v_email
    AND s.is_active = true;

  IF NOT FOUND THEN
    INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
    VALUES (
      'login_denied',
      'auth',
      v_email,
      v_email,
      jsonb_build_object('reason', 'not_allowlisted_or_inactive')
    );

    RETURN QUERY SELECT false, NULL::text, NULL::text;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, v_staff.role::text, v_staff.full_name;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_staff_access() TO authenticated;

-- 10. CSV Export audit logging RPC
CREATE OR REPLACE FUNCTION public.log_csv_export(
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_row_count integer DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff required';
  END IF;

  v_email := lower(trim(coalesce(auth.jwt()->>'email', '')));

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (
    'export',
    'shops',
    NULL,
    v_email,
    jsonb_build_object(
      'filters', coalesce(p_filters, '{}'::jsonb),
      'row_count', greatest(0, coalesce(p_row_count, 0))
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_csv_export(jsonb, integer) TO authenticated;

-- 11. Super-admin Revoke / Reinstate RPCs
CREATE OR REPLACE FUNCTION public.revoke_shop(
  p_shop_id uuid,
  p_reason text
)
RETURNS public.shops
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_reason text;
  v_updated public.shops%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can revoke certificates';
  END IF;

  v_clean_reason := trim(coalesce(p_reason, ''));
  IF length(v_clean_reason) < 3 THEN
    RAISE EXCEPTION 'A revocation reason of at least 3 characters is required';
  END IF;

  UPDATE public.shops
  SET
    status = 'revoked'::public.shop_status,
    revoked_reason = v_clean_reason,
    revoked_at = now(),
    updated_at = now()
  WHERE id = p_shop_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found';
  END IF;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.reinstate_shop(
  p_shop_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.shops
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated public.shops%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can reinstate certificates';
  END IF;

  PERFORM set_config('app.reinstate_note', coalesce(trim(p_reason), ''), true);

  UPDATE public.shops
  SET
    status = 'active'::public.shop_status,
    revoked_reason = NULL,
    revoked_at = NULL,
    updated_at = now()
  WHERE id = p_shop_id
  RETURNING * INTO v_updated;

  PERFORM set_config('app.reinstate_note', '', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found';
  END IF;

  RETURN v_updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.revoke_shop(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reinstate_shop(uuid, text) TO authenticated;

-- 12. Scan anomaly detection RPC (super_admin only)
CREATE OR REPLACE FUNCTION public.get_scan_anomalies(
  p_total_threshold integer DEFAULT 50,
  p_spike_24h_threshold integer DEFAULT 15
)
RETURNS TABLE (
  id uuid,
  uid text,
  shop_name text,
  ward text,
  computed_status text,
  scan_count integer,
  scans_last_24h bigint,
  last_scanned_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can view scan anomalies';
  END IF;

  RETURN QUERY
  WITH recent AS (
    SELECT
      se.uid,
      count(*) AS cnt_24h
    FROM public.scan_events se
    WHERE se.scanned_at >= now() - interval '24 hours'
    GROUP BY se.uid
  )
  SELECT
    s.id,
    s.uid,
    s.shop_name,
    s.ward,
    public.compute_shop_status(s.status, s.valid_until) AS computed_status,
    s.scan_count,
    coalesce(r.cnt_24h, 0) AS scans_last_24h,
    s.last_scanned_at
  FROM public.shops s
  LEFT JOIN recent r ON r.uid = s.uid
  WHERE s.scan_count >= greatest(1, p_total_threshold)
     OR coalesce(r.cnt_24h, 0) >= greatest(1, p_spike_24h_threshold)
  ORDER BY coalesce(r.cnt_24h, 0) DESC, s.scan_count DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_scan_anomalies(integer, integer) TO authenticated;

-- 13. Lightweight keep-alive RPC (prevents Supabase free-tier auto-pause)
CREATE OR REPLACE FUNCTION public.ping()
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT now();
$$;

GRANT EXECUTE ON FUNCTION public.ping() TO anon, authenticated;
