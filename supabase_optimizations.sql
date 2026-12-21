-- ============================================================================
-- Pramanam (HWMS) Supabase Performance Optimizations
-- ============================================================================
-- HOW TO RUN IN SUPABASE SQL EDITOR:
--   1. Run Section 1 (CREATE INDEX CONCURRENTLY statements) ONE STATEMENT AT A TIME
--      by highlighting each line and clicking "Run" (Postgres does not allow
--      CREATE INDEX CONCURRENTLY inside a multi-statement transaction block).
--   2. You can run Sections 2 & 3 together in one click.
-- ============================================================================

-- ============================================================================
-- SECTION 1: Concurrent Indexes for Filters, Sorts, RLS, and Search
-- ============================================================================

-- Enable trigram indexing for fast ILIKE '%...%' searches
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Staff table (used by is_staff(), is_super_admin(), and allowlist checks)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staff_email_active
  ON public.staff (email, is_active)
  INCLUDE (role, full_name);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_staff_created_at_asc
  ON public.staff (created_at ASC);

-- Shops table (filter columns, sort columns, creator tracking, and search)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_created_by
  ON public.shops (created_by);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_district
  ON public.shops (district);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_ward_status_created
  ON public.shops (ward, status, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_status_updated_at
  ON public.shops (status, updated_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_status_valid_issue
  ON public.shops (status, valid_until, issue_date DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_shop_name_trgm
  ON public.shops USING gin (shop_name gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_owner_name_trgm
  ON public.shops USING gin (owner_name gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_shops_uid_trgm
  ON public.shops USING gin (uid gin_trgm_ops);

-- Audit log table (filtered by action, actor_email, entity, created_at)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_entity_created_at
  ON public.audit_log (entity, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_action_created_at
  ON public.audit_log (action, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_actor_created_at
  ON public.audit_log (actor_email, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_actor_trgm
  ON public.audit_log USING gin (actor_email gin_trgm_ops);

-- ============================================================================
-- SECTION 2: Optimized RLS Helper Functions & Policies (InitPlan Caching)
-- Wrapping auth.jwt() / helper calls in (select ...) lets Postgres evaluate
-- them once per statement instead of re-evaluating per scanned row.
-- ============================================================================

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
    WHERE s.email = lower(trim(coalesce(((select auth.jwt())->>'email'), '')))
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
    WHERE s.email = lower(trim(coalesce(((select auth.jwt())->>'email'), '')))
      AND s.is_active = true
      AND s.role = 'super_admin'::public.staff_role
  );
$$;

-- Staff policies
DROP POLICY IF EXISTS staff_select_self_or_admin ON public.staff;
CREATE POLICY staff_select_self_or_admin
ON public.staff
FOR SELECT
TO authenticated
USING (
  (select public.is_super_admin())
  OR (
    is_active = true
    AND email = lower(trim(coalesce(((select auth.jwt())->>'email'), '')))
  )
);

DROP POLICY IF EXISTS staff_insert_admin_only ON public.staff;
CREATE POLICY staff_insert_admin_only
ON public.staff
FOR INSERT
TO authenticated
WITH CHECK ((select public.is_super_admin()));

DROP POLICY IF EXISTS staff_update_admin_only ON public.staff;
CREATE POLICY staff_update_admin_only
ON public.staff
FOR UPDATE
TO authenticated
USING ((select public.is_super_admin()))
WITH CHECK ((select public.is_super_admin()));

DROP POLICY IF EXISTS staff_delete_admin_only ON public.staff;
CREATE POLICY staff_delete_admin_only
ON public.staff
FOR DELETE
TO authenticated
USING ((select public.is_super_admin()));

-- Shops policies
DROP POLICY IF EXISTS shops_select_staff_only ON public.shops;
CREATE POLICY shops_select_staff_only
ON public.shops
FOR SELECT
TO authenticated
USING ((select public.is_staff()));

DROP POLICY IF EXISTS shops_insert_staff_only ON public.shops;
CREATE POLICY shops_insert_staff_only
ON public.shops
FOR INSERT
TO authenticated
WITH CHECK ((select public.is_staff()));

DROP POLICY IF EXISTS shops_update_staff_only ON public.shops;
CREATE POLICY shops_update_staff_only
ON public.shops
FOR UPDATE
TO authenticated
USING ((select public.is_staff()))
WITH CHECK ((select public.is_staff()));

-- Audit log policies
DROP POLICY IF EXISTS audit_log_select_admin_only ON public.audit_log;
CREATE POLICY audit_log_select_admin_only
ON public.audit_log
FOR SELECT
TO authenticated
USING ((select public.is_super_admin()));

DROP POLICY IF EXISTS audit_log_insert_staff_only ON public.audit_log;
CREATE POLICY audit_log_insert_staff_only
ON public.audit_log
FOR INSERT
TO authenticated
WITH CHECK (
  (select public.is_staff())
  AND actor_email = lower(trim(coalesce(((select auth.jwt())->>'email'), '')))
);

-- Scan events policies
DROP POLICY IF EXISTS scan_events_select_admin_only ON public.scan_events;
CREATE POLICY scan_events_select_admin_only
ON public.scan_events
FOR SELECT
TO authenticated
USING ((select public.is_super_admin()));

-- Letterpad settings policies
DROP POLICY IF EXISTS letterpad_settings_select_staff ON public.letterpad_settings;
CREATE POLICY letterpad_settings_select_staff
ON public.letterpad_settings
FOR SELECT
TO authenticated
USING ((select public.is_staff()));

DROP POLICY IF EXISTS letterpad_settings_insert_admin ON public.letterpad_settings;
CREATE POLICY letterpad_settings_insert_admin
ON public.letterpad_settings
FOR INSERT
TO authenticated
WITH CHECK ((select public.is_super_admin()));

DROP POLICY IF EXISTS letterpad_settings_update_admin ON public.letterpad_settings;
CREATE POLICY letterpad_settings_update_admin
ON public.letterpad_settings
FOR UPDATE
TO authenticated
USING ((select public.is_super_admin()))
WITH CHECK ((select public.is_super_admin()));

-- ============================================================================
-- SECTION 3: Fast Aggregation RPCs (Eliminates Full-Table Scans & Multi-Queries)
-- ============================================================================

-- Single-pass aggregate stats for /dashboard/admin (replaces 5 separate queries)
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS TABLE (
  total_shops bigint,
  active_shops bigint,
  expired_shops bigint,
  revoked_shops bigint,
  total_scans bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today_ist date;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can view admin dashboard statistics';
  END IF;

  v_today_ist := (timezone('Asia/Kolkata', now()))::date;

  RETURN QUERY
  SELECT
    count(*)::bigint AS total_shops,
    count(*) FILTER (
      WHERE s.status <> 'revoked'::public.shop_status AND s.valid_until >= v_today_ist
    )::bigint AS active_shops,
    count(*) FILTER (
      WHERE s.status <> 'revoked'::public.shop_status AND s.valid_until < v_today_ist
    )::bigint AS expired_shops,
    count(*) FILTER (
      WHERE s.status = 'revoked'::public.shop_status
    )::bigint AS revoked_shops,
    coalesce(sum(s.scan_count), 0)::bigint AS total_scans
  FROM public.shops s
  WHERE s.deleted_at IS NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_stats() TO authenticated;

-- Distinct wards list for /dashboard filter dropdown (replaces fetching 500 rows)
CREATE OR REPLACE FUNCTION public.get_distinct_wards()
RETURNS TABLE (ward text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff required';
  END IF;

  RETURN QUERY
  SELECT DISTINCT s.ward
  FROM public.shops s
  WHERE s.deleted_at IS NULL
    AND length(trim(s.ward)) > 0
  ORDER BY s.ward ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_distinct_wards() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_distinct_wards() TO authenticated;
