-- Phase 1: Immutability guards, UID assignment, and automatic audit logging triggers

-- 1. Enforce insert-only audit_log
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is strictly insert-only; % operations are forbidden', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_log_no_update_delete ON public.audit_log;
CREATE TRIGGER trg_audit_log_no_update_delete
BEFORE UPDATE OR DELETE ON public.audit_log
FOR EACH ROW
EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 2. Staff email normalization & audit trigger
CREATE OR REPLACE FUNCTION public.staff_before_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  NEW.full_name := trim(NEW.full_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_staff_before_write ON public.staff;
CREATE TRIGGER trg_staff_before_write
BEFORE INSERT OR UPDATE ON public.staff
FOR EACH ROW
EXECUTE FUNCTION public.staff_before_write();

CREATE OR REPLACE FUNCTION public.staff_after_change_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text;
  v_target_email text;
  v_details jsonb;
BEGIN
  v_actor := coalesce(nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''), 'system');

  IF TG_OP = 'INSERT' THEN
    v_target_email := NEW.email;
    v_details := jsonb_build_object(
      'operation', 'INSERT',
      'new', jsonb_build_object('email', NEW.email, 'full_name', NEW.full_name, 'role', NEW.role, 'is_active', NEW.is_active)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    v_target_email := NEW.email;
    v_details := jsonb_build_object(
      'operation', 'UPDATE',
      'old', jsonb_build_object('full_name', OLD.full_name, 'role', OLD.role, 'is_active', OLD.is_active),
      'new', jsonb_build_object('full_name', NEW.full_name, 'role', NEW.role, 'is_active', NEW.is_active)
    );
  ELSE
    v_target_email := OLD.email;
    v_details := jsonb_build_object(
      'operation', 'DELETE',
      'old', jsonb_build_object('email', OLD.email, 'full_name', OLD.full_name, 'role', OLD.role)
    );
  END IF;

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES ('staff_change', 'staff', v_target_email, v_actor, v_details);

  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_staff_after_audit ON public.staff;
CREATE TRIGGER trg_staff_after_audit
AFTER INSERT OR UPDATE OR DELETE ON public.staff
FOR EACH ROW
EXECUTE FUNCTION public.staff_after_change_audit();

-- 3. Shops BEFORE INSERT: generate random UID, force defaults & creator email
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
  NEW.phone := nullif(trim(coalesce(NEW.phone, '')), '');
  NEW.address := trim(NEW.address);
  NEW.ward := trim(NEW.ward);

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

DROP TRIGGER IF EXISTS trg_shops_before_insert ON public.shops;
CREATE TRIGGER trg_shops_before_insert
BEFORE INSERT ON public.shops
FOR EACH ROW
EXECUTE FUNCTION public.shops_before_insert();

-- 4. Shops BEFORE UPDATE: enforce immutable fields & super_admin-only revocation
CREATE OR REPLACE FUNCTION public.shops_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Internal scan counter update from verify_shop RPC only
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
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Internal verify may only update scan metrics';
    END IF;
    RETURN NEW;
  END IF;

  -- Strictly immutable fields for ALL roles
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

  -- Revocation / reinstatement restricted to super_admin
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

DROP TRIGGER IF EXISTS trg_shops_before_update ON public.shops;
CREATE TRIGGER trg_shops_before_update
BEFORE UPDATE ON public.shops
FOR EACH ROW
EXECUTE FUNCTION public.shops_before_update();

-- 5. Shops AFTER INSERT / UPDATE: automatic audit_log entries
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

  -- UPDATE classification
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

    -- Skip no-op updates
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

DROP TRIGGER IF EXISTS trg_shops_after_audit ON public.shops;
CREATE TRIGGER trg_shops_after_audit
AFTER INSERT OR UPDATE ON public.shops
FOR EACH ROW
EXECUTE FUNCTION public.shops_after_change_audit();
