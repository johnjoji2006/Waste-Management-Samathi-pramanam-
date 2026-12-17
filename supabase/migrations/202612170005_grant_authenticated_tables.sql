-- Explicit table privileges for authenticated role on fresh Supabase projects.
-- RLS policies and triggers still enforce staff allowlist, super_admin, and immutability rules.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.shops TO authenticated;
GRANT SELECT ON public.shops_with_status TO authenticated;
GRANT SELECT, INSERT ON public.audit_log TO authenticated;
GRANT SELECT ON public.scan_events TO authenticated;
