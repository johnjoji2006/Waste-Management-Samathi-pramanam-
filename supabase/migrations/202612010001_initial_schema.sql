-- Phase 1: Initial schema for Pramanam (Hygiene Waste Management Samathi)
-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Custom enum types
DO $$ BEGIN
  CREATE TYPE public.staff_role AS ENUM ('creator', 'super_admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.shop_status AS ENUM ('active', 'revoked');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 1. Staff allowlist table
CREATE TABLE IF NOT EXISTS public.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role public.staff_role NOT NULL DEFAULT 'creator',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_email_lowercase CHECK (email = lower(trim(email))),
  CONSTRAINT staff_email_nonempty CHECK (length(trim(email)) > 3),
  CONSTRAINT staff_fullname_nonempty CHECK (length(trim(full_name)) > 0)
);

-- 2. Shops registry table
-- Note: "expired" is never stored; it is derived via compute_shop_status / shops_with_status view.
CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uid text NOT NULL UNIQUE,
  shop_name text NOT NULL,
  owner_name text NOT NULL,
  phone text,
  address text NOT NULL,
  ward text NOT NULL,
  issue_date date NOT NULL,
  valid_until date NOT NULL,
  status public.shop_status NOT NULL DEFAULT 'active',
  revoked_reason text,
  revoked_at timestamptz,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  scan_count integer NOT NULL DEFAULT 0,
  last_scanned_at timestamptz,
  CONSTRAINT shops_uid_format CHECK (uid ~ '^HWMS-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'),
  CONSTRAINT shops_valid_date_range CHECK (valid_until >= issue_date),
  CONSTRAINT shops_scan_count_nonneg CHECK (scan_count >= 0),
  CONSTRAINT shops_shop_name_nonempty CHECK (length(trim(shop_name)) > 0),
  CONSTRAINT shops_owner_name_nonempty CHECK (length(trim(owner_name)) > 0),
  CONSTRAINT shops_address_nonempty CHECK (length(trim(address)) > 0),
  CONSTRAINT shops_ward_nonempty CHECK (length(trim(ward)) > 0)
);

-- Indexes for fast filtering, pagination, and free-tier efficiency
CREATE INDEX IF NOT EXISTS idx_shops_status ON public.shops (status);
CREATE INDEX IF NOT EXISTS idx_shops_valid_until ON public.shops (valid_until);
CREATE INDEX IF NOT EXISTS idx_shops_ward ON public.shops (ward);
CREATE INDEX IF NOT EXISTS idx_shops_issue_date ON public.shops (issue_date DESC);
CREATE INDEX IF NOT EXISTS idx_shops_created_at ON public.shops (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shops_scan_count ON public.shops (scan_count DESC);

-- 3. Insert-only audit log
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL CHECK (
    action IN (
      'create',
      'update',
      'status_change',
      'revoke',
      'reinstate',
      'export',
      'staff_change',
      'login_denied'
    )
  ),
  entity text NOT NULL,
  entity_id text,
  actor_email text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON public.audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON public.audit_log (action);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor_email ON public.audit_log (actor_email);

-- 4. Lightweight scan events for 24h spike / anomaly detection (no raw PII)
CREATE TABLE IF NOT EXISTS public.scan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uid text NOT NULL,
  scanned_at timestamptz NOT NULL DEFAULT now(),
  visitor_hash text
);

CREATE INDEX IF NOT EXISTS idx_scan_events_uid_scanned_at ON public.scan_events (uid, scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_events_scanned_at ON public.scan_events (scanned_at DESC);

-- 5. Derived status helper (Asia/Kolkata local date for Kerala, India)
CREATE OR REPLACE FUNCTION public.compute_shop_status(
  p_status public.shop_status,
  p_valid_until date
)
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_status = 'revoked'::public.shop_status THEN 'revoked'
    WHEN p_valid_until < (timezone('Asia/Kolkata', now()))::date THEN 'expired'
    ELSE 'active'
  END;
$$;

-- View with security_invoker so RLS on public.shops is always enforced
CREATE OR REPLACE VIEW public.shops_with_status
WITH (security_invoker = true) AS
SELECT
  s.*,
  public.compute_shop_status(s.status, s.valid_until) AS computed_status
FROM public.shops s;
