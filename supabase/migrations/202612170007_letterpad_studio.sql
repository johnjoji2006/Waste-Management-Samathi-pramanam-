-- Upgrade letterpad_settings to support Canva-style visual layout JSON,
-- custom uploaded seal/logo images, and header email/website contact line.
-- Safe to run whether 202612170006 was already executed or not.

CREATE TABLE IF NOT EXISTS public.letterpad_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  phones text NOT NULL,
  contact_line text NOT NULL DEFAULT 'Email: mail.hwms@gmail.com  |  Web: hwms.in',
  heading text NOT NULL,
  opening_line text NOT NULL,
  closing_paragraph text NOT NULL,
  pcb_consent_line text NOT NULL,
  default_district text NOT NULL,
  signatory_label text NOT NULL,
  layout_json jsonb,
  updated_by text NOT NULL DEFAULT 'system',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.letterpad_settings
  ADD COLUMN IF NOT EXISTS contact_line text NOT NULL DEFAULT 'Email: mail.hwms@gmail.com  |  Web: hwms.in';

ALTER TABLE public.letterpad_settings
  ADD COLUMN IF NOT EXISTS layout_json jsonb;

INSERT INTO public.letterpad_settings (
  id,
  phones,
  contact_line,
  heading,
  opening_line,
  closing_paragraph,
  pcb_consent_line,
  default_district,
  signatory_label,
  updated_by
)
VALUES (
  1,
  'Ph: 9849516290, 9495334797, 9947231274',
  'Email: mail.hwms@gmail.com  |  Web: hwms.in',
  'TO WHOMSOEVER IT MAY CONCERN',
  'THIS IS TO CONFIRM THAT THE POULTRY WASTE GENERATED FROM',
  'WOULD BE LIFTED BY US, TO AVOID ANY PUBLIC NUISANCE, TO M/s ASHAN EXPORTS & FURNISHERS, INDUSTRIAL DEVELOPMENT AREA, EDAYAR, FOR A PERIOD OF 1 YEAR.',
  'PCB CONSENT NO. PCB/ESC/IC/CO-49/2022.',
  'Kottayam',
  'FOR SECRETARY',
  'system'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.letterpad_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.letterpad_settings FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.letterpad_settings TO authenticated;

DROP POLICY IF EXISTS letterpad_settings_select_staff ON public.letterpad_settings;
CREATE POLICY letterpad_settings_select_staff
ON public.letterpad_settings
FOR SELECT
TO authenticated
USING (public.is_staff());

DROP POLICY IF EXISTS letterpad_settings_insert_admin ON public.letterpad_settings;
CREATE POLICY letterpad_settings_insert_admin
ON public.letterpad_settings
FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS letterpad_settings_update_admin ON public.letterpad_settings;
CREATE POLICY letterpad_settings_update_admin
ON public.letterpad_settings
FOR UPDATE
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.letterpad_settings_before_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_actor text;
BEGIN
  NEW.id := 1;
  NEW.phones := trim(NEW.phones);
  NEW.contact_line := trim(NEW.contact_line);
  NEW.heading := trim(NEW.heading);
  NEW.opening_line := trim(NEW.opening_line);
  NEW.closing_paragraph := trim(NEW.closing_paragraph);
  NEW.pcb_consent_line := trim(NEW.pcb_consent_line);
  NEW.default_district := trim(NEW.default_district);
  NEW.signatory_label := trim(NEW.signatory_label);

  v_actor := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');
  NEW.updated_by := coalesce(v_actor, 'system');
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_letterpad_settings_before_write ON public.letterpad_settings;
CREATE TRIGGER trg_letterpad_settings_before_write
BEFORE INSERT OR UPDATE ON public.letterpad_settings
FOR EACH ROW
EXECUTE FUNCTION public.letterpad_settings_before_write();

CREATE OR REPLACE FUNCTION public.letterpad_settings_after_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text;
BEGIN
  v_actor := coalesce(
    nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''),
    NEW.updated_by,
    'system'
  );

  INSERT INTO public.audit_log (action, entity, entity_id, actor_email, details)
  VALUES (
    'update',
    'letterpad_settings',
    '1',
    v_actor,
    jsonb_build_object(
      'old', to_jsonb(OLD) - 'updated_at' - 'updated_by' - 'layout_json',
      'new', to_jsonb(NEW) - 'updated_at' - 'updated_by' - 'layout_json',
      'layout_updated', (NEW.layout_json IS DISTINCT FROM OLD.layout_json)
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_letterpad_settings_after_update ON public.letterpad_settings;
CREATE TRIGGER trg_letterpad_settings_after_update
AFTER UPDATE ON public.letterpad_settings
FOR EACH ROW
EXECUTE FUNCTION public.letterpad_settings_after_update();
