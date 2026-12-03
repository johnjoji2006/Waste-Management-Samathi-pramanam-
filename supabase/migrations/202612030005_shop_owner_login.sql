-- Migration 0005: Allow Super Admin to assign an owner_email to each shop
-- so registered shops can sign in via Google OAuth to view/download their own letterpad.

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS owner_email text;

DO $$ BEGIN
  ALTER TABLE public.shops
    ADD CONSTRAINT shops_owner_email_lowercase
    CHECK (owner_email IS NULL OR owner_email = lower(trim(owner_email)));
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS idx_shops_owner_email
  ON public.shops (owner_email)
  WHERE owner_email IS NOT NULL;

-- Recreate shops_with_status view so it exposes the new owner_email column
DROP VIEW IF EXISTS public.shops_with_status;
CREATE VIEW public.shops_with_status
WITH (security_invoker = true) AS
SELECT
  s.*,
  public.compute_shop_status(s.status, s.valid_until) AS computed_status
FROM public.shops s;

GRANT SELECT ON public.shops_with_status TO authenticated;

-- Allow authenticated shop owners to SELECT only the shop(s) assigned to their email.
-- INSERT/UPDATE remain strictly restricted to staff (is_staff()).
DROP POLICY IF EXISTS shops_select_owner_own ON public.shops;
CREATE POLICY shops_select_owner_own
ON public.shops
FOR SELECT
TO authenticated
USING (
  owner_email IS NOT NULL
  AND owner_email = lower(trim(coalesce(auth.jwt()->>'email', '')))
);

-- Update BEFORE INSERT trigger to normalize owner_email and restrict assignment to super_admin
CREATE OR REPLACE FUNCTION public.shops_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_jwt_email text;
BEGIN
  v_jwt_email := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');

  NEW.uid := public.generate_shop_uid();
  NEW.shop_name := trim(NEW.shop_name);
  NEW.owner_name := trim(NEW.owner_name);
  NEW.owner_email := nullif(lower(trim(coalesce(NEW.owner_email, ''))), '');
  NEW.phone := nullif(trim(coalesce(NEW.phone, '')), '');
  NEW.address := trim(NEW.address);
  NEW.ward := trim(NEW.ward);

  IF NEW.owner_email IS NOT NULL AND v_jwt_email IS NOT NULL AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can assign a shop login email';
  END IF;

  IF v_jwt_email IS NOT NULL THEN
    NEW.created_by := v_jwt_email;
  ELSE
    NEW.created_by := lower(trim(coalesce(nullif(NEW.created_by, ''), 'system')));
  END IF;

  NEW.status := 'active'::public.shop_status;
  NEW.revoked_reason := NULL;
  NEW.revoked_at := NULL;
  NEW.scan_count := 0;
  NEW.last_scanned_at := NULL;
  NEW.created_at := now();
  NEW.updated_at := now();

  RETURN NEW;
END;
$$;

-- Update BEFORE UPDATE trigger to guard owner_email changes (super_admin only)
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
       OR NEW.owner_email IS DISTINCT FROM OLD.owner_email
       OR NEW.phone IS DISTINCT FROM OLD.phone
       OR NEW.address IS DISTINCT FROM OLD.address
       OR NEW.ward IS DISTINCT FROM OLD.ward
       OR NEW.issue_date IS DISTINCT FROM OLD.issue_date
       OR NEW.valid_until IS DISTINCT FROM OLD.valid_until
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.revoked_reason IS DISTINCT FROM OLD.revoked_reason
       OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at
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

  NEW.owner_email := nullif(lower(trim(coalesce(NEW.owner_email, ''))), '');

  IF NEW.owner_email IS DISTINCT FROM OLD.owner_email THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: only super_admin can assign or change a shop login email';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.revoked_reason IS DISTINCT FROM OLD.revoked_reason
     OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: only super_admin can revoke or reinstate a certificate';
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

-- Update AFTER INSERT/UPDATE audit trigger to log owner_email assignment changes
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
        'owner_email', NEW.owner_email,
        'ward', NEW.ward,
        'issue_date', NEW.issue_date,
        'valid_until', NEW.valid_until
      )
    );
    RETURN NEW;
  END IF;

  IF OLD.status = 'active'::public.shop_status AND NEW.status = 'revoked'::public.shop_status THEN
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
    IF OLD.owner_name IS DISTINCT FROM NEW.owner_name THEN
      v_changes := v_changes || jsonb_build_object('owner_name', jsonb_build_object('from', OLD.owner_name, 'to', NEW.owner_name));
    END IF;
    IF OLD.owner_email IS DISTINCT FROM NEW.owner_email THEN
      v_changes := v_changes || jsonb_build_object('owner_email', jsonb_build_object('from', OLD.owner_email, 'to', NEW.owner_email));
    END IF;
    IF OLD.phone IS DISTINCT FROM NEW.phone THEN
      v_changes := v_changes || jsonb_build_object('phone', jsonb_build_object('from', OLD.phone, 'to', NEW.phone));
    END IF;
    IF OLD.address IS DISTINCT FROM NEW.address THEN
      v_changes := v_changes || jsonb_build_object('address', jsonb_build_object('from', OLD.address, 'to', NEW.address));
    END IF;
    IF OLD.ward IS DISTINCT FROM NEW.ward THEN
      v_changes := v_changes || jsonb_build_object('ward', jsonb_build_object('from', OLD.ward, 'to', NEW.ward));
    END IF;
    IF OLD.issue_date IS DISTINCT FROM NEW.issue_date THEN
      v_changes := v_changes || jsonb_build_object('issue_date', jsonb_build_object('from', OLD.issue_date, 'to', NEW.issue_date));
    END IF;
    IF OLD.valid_until IS DISTINCT FROM NEW.valid_until THEN
      v_changes := v_changes || jsonb_build_object('valid_until', jsonb_build_object('from', OLD.valid_until, 'to', NEW.valid_until));
    END IF;

    IF v_changes = '{}'::jsonb THEN
      RETURN NEW;
    END IF;

    v_changes := jsonb_build_object('shop_id', NEW.id, 'uid', NEW.uid, 'changes', v_changes);
  END IF;

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (v_action, 'shops', NEW.uid, v_actor, v_changes);

  RETURN NEW;
END;
$$;

-- Unified portal access check for Google OAuth callback:
-- Checks staff allowlist first, then assigned shops.owner_email; otherwise logs login_denied.
CREATE OR REPLACE FUNCTION public.check_portal_access()
RETURNS TABLE (
  access_type text,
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
  v_shop_owner text;
BEGIN
  v_email := lower(trim(coalesce(auth.jwt()->>'email', '')));

  IF v_email = '' THEN
    RETURN QUERY SELECT 'denied'::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT *
  INTO v_staff
  FROM public.staff s
  WHERE s.email = v_email
    AND s.is_active = true;

  IF FOUND THEN
    RETURN QUERY SELECT 'staff'::text, v_staff.role::text, v_staff.full_name;
    RETURN;
  END IF;

  SELECT s.owner_name
  INTO v_shop_owner
  FROM public.shops s
  WHERE s.owner_email = v_email
  ORDER BY s.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN QUERY SELECT 'shop'::text, 'shop_owner'::text, v_shop_owner;
    RETURN;
  END IF;

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (
    'login_denied',
    'auth',
    v_email,
    v_email,
    jsonb_build_object('reason', 'not_allowlisted_staff_or_shop')
  );

  RETURN QUERY SELECT 'denied'::text, NULL::text, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_portal_access() TO authenticated;
