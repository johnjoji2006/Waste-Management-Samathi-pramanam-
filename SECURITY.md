# Security Architecture & Threat Model — Pramanam

This document summarizes the threat model for **Pramanam** (Hygiene Waste Management Samathi) and how each safeguard is enforced across the database, server, and client layers.

---

## 1. Forged or Photocopy-Tampered Letterpads

- **Threat**: Forgers fabricate Reference IDs, guess sequential certificate numbers, or alter printed shop names/validity dates on paper letterpads.
- **Safeguards**:
  - **Cryptographic Non-Guessable UIDs**: `public.generate_shop_uid()` uses `pgcrypto` `gen_random_bytes` with rejection sampling over a 31-character unambiguous uppercase alphabet (`23456789ABCDEFGHJKMNPQRSTUVWXYZ`, excluding `0/O/1/I/L`). `shops_before_insert` unconditionally overwrites any client-provided `uid`.
  - **QR Live Verification**: Inspectors and the public verify live status (`ACTIVE` / `EXPIRED` / `REVOKED`) and exact registered details at `/verify/[uid]` with zero login.
  - **Physical + Print Defenses**: A4 PDFs include an anti-copy geometric border, repeating UID microtext, and a dedicated physical stamp & authorized signature block.
  - **Scan Anomaly Detection**: `verify_shop` atomically increments `scan_count` and logs a coarse SHA-256 visitor hash (`scan_events`, no raw IP/UA PII). Super Admins inspect high-total or 24-hour scan spikes via `get_scan_anomalies` in `/dashboard/admin`.

## 2. Unauthorized Access via Google OAuth

- **Threat**: Anyone with a Google account signs into `/login` and attempts to query or modify shop records.
- **Safeguards**:
  - **Callback Verification**: `/auth/callback` invokes `check_staff_access()`. Non-allowlisted or deactivated users are immediately signed out (`supabase.auth.signOut()`), redirected to `/login?error=denied`, and logged as `login_denied` in `audit_log`.
  - **Database RLS Enforcement**: Every table enables Row Level Security. `is_staff()` and `is_super_admin()` (`SECURITY DEFINER`) verify `lower(auth.jwt()->>'email')` against active rows in `public.staff`. Even if a user holds a valid Supabase JWT outside the app UI, PostgREST returns zero rows.

## 3. Public Data Scraping & Enumeration

- **Threat**: Anonymous attackers enumerate all registered shops, scrape owner phone numbers, or probe `/verify/[uid]`.
- **Safeguards**:
  - **No Anon Table Access**: `anon` privileges on `shops`, `staff`, `audit_log`, and `scan_events` are completely revoked.
  - **Scoped Verification RPC**: `/verify/[uid]` calls `verify_shop(p_uid, p_visitor_hash)` (`SECURITY DEFINER`), which validates UID regex format first and returns only public certificate fields (excluding `phone`, `created_by`, `revoked_reason`, and internal metadata).
  - **Uniform Error & Timing**: Invalid formats and unknown UIDs render the identical "Not a valid Samathi certificate" layout with a minimum response-time floor and `<meta name="robots" content="noindex, nofollow">` headers.
  - **Rate Limiting**: `src/proxy.ts` enforces per-IP sliding-window rate limits on `/verify/*` and `/api/*`.

## 4. Insider Tampering & Privilege Escalation

- **Threat**: A `creator` attempts to rename a shop to match another business, alter a UID, forge scan counts, delete records, revoke/reinstate certificates, or erase audit logs.
- **Safeguards**:
  - **Immutable Columns Trigger**: `shops_before_update` rejects any modification to `id`, `uid`, `shop_name`, `created_at`, `created_by`, `scan_count`, or `last_scanned_at` (except internal `app.internal_verify` scan increments).
  - **Role Separation**: `shops_before_update` blocks changes to `status`, `revoked_reason`, and `revoked_at` unless `is_super_admin()` is true. `DELETE` on `shops` is revoked for `authenticated`.
  - **Insert-Only Audit Log**: `audit_log` revokes `UPDATE` and `DELETE` privileges, enforces a `BEFORE UPDATE OR DELETE` trigger that raises an exception, and restricts `SELECT` to `is_super_admin()`. Mutations on `shops` and `staff`, CSV exports (`log_csv_export`), and denied logins (`check_staff_access`) are all recorded automatically.

## 5. Client-Side & Transport Hardening

- **CSV Formula Injection**: `sanitizeCsvFormula` prefixes any cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` (including after leading spaces) with `'`.
- **HTTP Security Headers**: `next.config.ts` and `src/proxy.ts` set `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **No Service Role Key Exposure**: The runtime application uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
