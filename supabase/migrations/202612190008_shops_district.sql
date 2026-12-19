-- Add district column to public.shops so creators pick each shop's Kerala district
-- during registration and it prints directly onto that shop's A4 PDF letterpad.

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS district text;

-- Update BEFORE INSERT normalization trigger to trim optional district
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
  NEW.district := nullif(trim(coalesce(NEW.district, '')), '');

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

-- Recreate shops_with_status view so it includes the new district column
DROP VIEW IF EXISTS public.shops_with_status;
CREATE VIEW public.shops_with_status
WITH (security_invoker = true) AS
SELECT
  s.*,
  public.compute_shop_status(s.status, s.valid_until) AS computed_status
FROM public.shops s;

GRANT SELECT ON public.shops_with_status TO authenticated;
