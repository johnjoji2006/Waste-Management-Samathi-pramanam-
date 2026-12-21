-- Super-admin soft delete, 60-day recycle bin with auto-purge, and audit logging.

-- 1. Soft-delete columns on public.shops
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by text,
  ADD COLUMN IF NOT EXISTS delete_reason text;

CREATE INDEX IF NOT EXISTS idx_shops_deleted_at
  ON public.shops (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- 2. Extend audit_log action CHECK constraint to allow delete, restore, purge
ALTER TABLE public.audit_log
  DROP CONSTRAINT IF EXISTS audit_log_action_check;

ALTER TABLE public.audit_log
  ADD CONSTRAINT audit_log_action_check CHECK (
    action IN (
      'create',
      'update',
      'status_change',
      'revoke',
      'reinstate',
      'delete',
      'restore',
      'purge',
      'export',
      'staff_change',
      'login_denied'
    )
  );

-- 3. Exclude soft-deleted shops from public.shops_with_status view
DROP VIEW IF EXISTS public.shops_with_status;
CREATE VIEW public.shops_with_status
WITH (security_invoker = true) AS
SELECT
  s.*,
  public.compute_shop_status(s.status, s.valid_until) AS computed_status
FROM public.shops s
WHERE s.deleted_at IS NULL;

GRANT SELECT ON public.shops_with_status TO authenticated;

-- 4. Exclude soft-deleted shops from public verification RPC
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

  IF v_clean_uid !~ '^HWMS-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$' THEN
    RETURN;
  END IF;

  SELECT *
  INTO v_shop
  FROM public.shops s
  WHERE s.uid = v_clean_uid
    AND s.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN;
  END IF;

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

-- 5. Exclude soft-deleted shops from admin stats, wards, and scan anomalies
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
  WHERE s.deleted_at IS NULL
    AND (
      s.scan_count >= greatest(1, p_total_threshold)
      OR coalesce(r.cnt_24h, 0) >= greatest(1, p_spike_24h_threshold)
    )
  ORDER BY coalesce(r.cnt_24h, 0) DESC, s.scan_count DESC;
END;
$$;

-- 6. Update BEFORE UPDATE and AFTER CHANGE audit triggers for soft-delete & restore
CREATE OR REPLACE FUNCTION public.shops_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('app.internal_verify', true) = '1' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.uid IS DISTINCT FROM OLD.uid
       OR NEW.shop_name IS DISTINCT FROM OLD.shop_name
       OR NEW.owner_name IS DISTINCT FROM OLD.owner_name
       OR NEW.phone IS DISTINCT FROM OLD.phone
       OR NEW.address IS DISTINCT FROM OLD.address
       OR NEW.ward IS DISTINCT FROM OLD.ward
       OR NEW.issue_date IS DISTINCT FROM OLD.issue_date
       OR NEW.valid_until IS DISTINCT FROM OLD.valid_until
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.revoked_reason IS DISTINCT FROM OLD.revoked_reason
       OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
       OR NEW.deleted_by IS DISTINCT FROM OLD.deleted_by
       OR NEW.delete_reason IS DISTINCT FROM OLD.delete_reason
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Internal verify may only update scan metrics';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Immutable field: id cannot be changed';
  END IF;
  IF NEW.uid IS DISTINCT FROM OLD.uid THEN
    RAISE EXCEPTION 'Immutable field: uid cannot be changed';
  END IF;
  IF NEW.shop_name IS DISTINCT FROM OLD.shop_name THEN
    RAISE EXCEPTION 'Immutable field: shop_name cannot be changed';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable field: created_at cannot be changed';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Immutable field: created_by cannot be changed';
  END IF;
  IF NEW.scan_count IS DISTINCT FROM OLD.scan_count OR NEW.last_scanned_at IS DISTINCT FROM OLD.last_scanned_at THEN
    RAISE EXCEPTION 'Immutable field: scan metrics cannot be edited manually';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.revoked_reason IS DISTINCT FROM OLD.revoked_reason
     OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: only super_admin can revoke or reinstate a certificate';
    END IF;
  END IF;

  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
     OR NEW.deleted_by IS DISTINCT FROM OLD.deleted_by
     OR NEW.delete_reason IS DISTINCT FROM OLD.delete_reason THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: only super_admin can delete or restore a certificate';
    END IF;
  END IF;

  NEW.owner_name := trim(NEW.owner_name);
  NEW.phone := nullif(trim(coalesce(NEW.phone, '')), '');
  NEW.address := trim(NEW.address);
  NEW.ward := trim(NEW.ward);
  NEW.updated_at := now();

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.shops_after_change_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text;
  v_action text;
  v_changes jsonb := '{}'::jsonb;
BEGIN
  IF TG_OP = 'UPDATE' AND current_setting('app.internal_verify', true) = '1' THEN
    RETURN NEW;
  END IF;

  v_actor := coalesce(nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''), NEW.created_by, 'system');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
    VALUES (
      'create',
      'shops',
      NEW.uid,
      v_actor,
      jsonb_build_object(
        'shop_id', NEW.id,
        'uid', NEW.uid,
        'shop_name', NEW.shop_name,
        'owner_name', NEW.owner_name,
        'ward', NEW.ward,
        'issue_date', NEW.issue_date,
        'valid_until', NEW.valid_until
      )
    );
    RETURN NEW;
  END IF;

  IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    v_action := 'delete';
    v_changes := jsonb_build_object(
      'shop_id', NEW.id,
      'uid', NEW.uid,
      'shop_name', NEW.shop_name,
      'delete_reason', NEW.delete_reason,
      'purge_after', NEW.deleted_at + interval '60 days'
    );
  ELSIF OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL THEN
    v_action := 'restore';
    v_changes := jsonb_build_object(
      'shop_id', NEW.id,
      'uid', NEW.uid,
      'shop_name', NEW.shop_name,
      'note', nullif(current_setting('app.restore_note', true), '')
    );
  ELSIF OLD.status = 'active'::public.shop_status AND NEW.status = 'revoked'::public.shop_status THEN
    v_action := 'revoke';
    v_changes := jsonb_build_object(
      'shop_id', NEW.id,
      'uid', NEW.uid,
      'shop_name', NEW.shop_name,
      'revoked_reason', NEW.revoked_reason
    );
  ELSIF OLD.status = 'revoked'::public.shop_status AND NEW.status = 'active'::public.shop_status THEN
    v_action := 'reinstate';
    v_changes := jsonb_build_object(
      'shop_id', NEW.id,
      'uid', NEW.uid,
      'shop_name', NEW.shop_name,
      'note', nullif(current_setting('app.reinstate_note', true), '')
    );
  ELSE
    v_action := 'update';
    IF NEW.owner_name IS DISTINCT FROM OLD.owner_name THEN
      v_changes := v_changes || jsonb_build_object('owner_name', jsonb_build_object('old', OLD.owner_name, 'new', NEW.owner_name));
    END IF;
    IF NEW.phone IS DISTINCT FROM OLD.phone THEN
      v_changes := v_changes || jsonb_build_object('phone', jsonb_build_object('old', OLD.phone, 'new', NEW.phone));
    END IF;
    IF NEW.address IS DISTINCT FROM OLD.address THEN
      v_changes := v_changes || jsonb_build_object('address', jsonb_build_object('old', OLD.address, 'new', NEW.address));
    END IF;
    IF NEW.ward IS DISTINCT FROM OLD.ward THEN
      v_changes := v_changes || jsonb_build_object('ward', jsonb_build_object('old', OLD.ward, 'new', NEW.ward));
    END IF;
    IF NEW.issue_date IS DISTINCT FROM OLD.issue_date THEN
      v_changes := v_changes || jsonb_build_object('issue_date', jsonb_build_object('old', OLD.issue_date, 'new', NEW.issue_date));
    END IF;
    IF NEW.valid_until IS DISTINCT FROM OLD.valid_until THEN
      v_changes := v_changes || jsonb_build_object('valid_until', jsonb_build_object('old', OLD.valid_until, 'new', NEW.valid_until));
    END IF;
  END IF;

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (v_action, 'shops', NEW.uid, v_actor, v_changes);

  RETURN NEW;
END;
$$;

-- 7. Auto-purge helper: permanently deletes shops in recycle bin older than 60 days
CREATE OR REPLACE FUNCTION public.purge_expired_recycle_bin()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.shops%ROWTYPE;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    DELETE FROM public.shops
    WHERE deleted_at IS NOT NULL
      AND deleted_at <= now() - interval '60 days'
    RETURNING *
  LOOP
    v_count := v_count + 1;
    INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
    VALUES (
      'purge',
      'shops',
      v_row.uid,
      'system',
      jsonb_build_object(
        'shop_id', v_row.id,
        'uid', v_row.uid,
        'shop_name', v_row.shop_name,
        'deleted_at', v_row.deleted_at,
        'deleted_by', v_row.deleted_by,
        'delete_reason', v_row.delete_reason,
        'auto_purged_after_days', 60
      )
    );
  END LOOP;

  RETURN v_count;
END;
$$;

-- 8. Super-admin RPCs: soft_delete_shop, restore_shop, purge_shop, get_recycle_bin_shops
CREATE OR REPLACE FUNCTION public.soft_delete_shop(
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
  v_actor text;
  v_updated public.shops%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can delete certificates';
  END IF;

  v_clean_reason := trim(coalesce(p_reason, ''));
  IF length(v_clean_reason) < 3 THEN
    RAISE EXCEPTION 'A deletion reason of at least 3 characters is required';
  END IF;

  v_actor := lower(trim(coalesce(auth.jwt()->>'email', '')));

  UPDATE public.shops
  SET
    deleted_at = now(),
    deleted_by = v_actor,
    delete_reason = v_clean_reason,
    updated_at = now()
  WHERE id = p_shop_id
    AND status = 'revoked'::public.shop_status
    AND deleted_at IS NULL
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only revoked certificates can be moved to the recycle bin';
  END IF;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_shop(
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
    RAISE EXCEPTION 'Forbidden: only super_admin can restore certificates';
  END IF;

  PERFORM set_config('app.restore_note', coalesce(trim(p_reason), ''), true);

  UPDATE public.shops
  SET
    deleted_at = NULL,
    deleted_by = NULL,
    delete_reason = NULL,
    updated_at = now()
  WHERE id = p_shop_id
    AND deleted_at IS NOT NULL
  RETURNING * INTO v_updated;

  PERFORM set_config('app.restore_note', '', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found in recycle bin';
  END IF;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_shop(
  p_shop_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text;
  v_deleted public.shops%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can permanently delete certificates';
  END IF;

  v_actor := lower(trim(coalesce(auth.jwt()->>'email', '')));

  DELETE FROM public.shops
  WHERE id = p_shop_id
    AND deleted_at IS NOT NULL
  RETURNING * INTO v_deleted;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found in recycle bin';
  END IF;

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (
    'purge',
    'shops',
    v_deleted.uid,
    v_actor,
    jsonb_build_object(
      'shop_id', v_deleted.id,
      'uid', v_deleted.uid,
      'shop_name', v_deleted.shop_name,
      'delete_reason', v_deleted.delete_reason,
      'note', nullif(trim(coalesce(p_reason, '')), '')
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_recycle_bin_shops()
RETURNS TABLE (
  id uuid,
  uid text,
  shop_name text,
  owner_name text,
  ward text,
  revoked_reason text,
  deleted_at timestamptz,
  deleted_by text,
  delete_reason text,
  purge_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can view the recycle bin';
  END IF;

  -- Auto-delete items that have been in the recycle bin for 60+ days
  PERFORM public.purge_expired_recycle_bin();

  RETURN QUERY
  SELECT
    s.id,
    s.uid,
    s.shop_name,
    s.owner_name,
    s.ward,
    s.revoked_reason,
    s.deleted_at,
    s.deleted_by,
    s.delete_reason,
    s.deleted_at + interval '60 days' AS purge_at
  FROM public.shops s
  WHERE s.deleted_at IS NOT NULL
  ORDER BY s.deleted_at DESC;
END;
$$;

-- 9. Run 60-day recycle bin cleanup automatically during keep-alive pings
CREATE OR REPLACE FUNCTION public.ping()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.purge_expired_recycle_bin();
  RETURN now();
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_recycle_bin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.soft_delete_shop(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restore_shop(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.purge_shop(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_recycle_bin_shops() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.soft_delete_shop(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_shop(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purge_shop(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_recycle_bin_shops() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ping() TO anon, authenticated;

-- 10. Distinct creators list for /dashboard "Created by" filter dropdown
CREATE OR REPLACE FUNCTION public.get_distinct_creators()
RETURNS TABLE (created_by text)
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
  SELECT DISTINCT s.created_by
  FROM public.shops s
  WHERE s.deleted_at IS NULL
    AND length(trim(s.created_by)) > 0
  ORDER BY s.created_by ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_distinct_creators() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_distinct_creators() TO authenticated;
