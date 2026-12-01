-- Seed initial Super Admin for Pramanam
-- IMPORTANT: Replace the placeholder email below with the real Google account email
-- of the initial Super Admin before running in your Supabase SQL Editor.

INSERT INTO public.staff (email, full_name, role, is_active)
VALUES (
  lower('admin@example.com'),
  'Initial Samathi Super Admin',
  'super_admin'::public.staff_role,
  true
)
ON CONFLICT (email) DO UPDATE
SET
  role = 'super_admin'::public.staff_role,
  is_active = true;
