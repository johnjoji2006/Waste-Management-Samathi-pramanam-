-- Fix: ensure verify_shop and reinstate_shop reset their transaction-local GUC flags
-- immediately after updating public.shops, so subsequent updates in the same
-- transaction (e.g. revoke_shop or test transactions) are not treated as internal_verify.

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
  WHERE s.uid = v_clean_uid;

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
