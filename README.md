# Pramanam — Anti-Counterfeit Letterpad & Shop Verification Portal

**Pramanam** is the official anti-counterfeit letterpad and shop clearance verification web portal built for **Hygiene Waste Management Samathi (Kerala, India)**. It replaces blank, forgeable paper letterpads with cryptographically random Reference IDs, client-side QR-embedded A4 PDF letterpads, and an instant zero-login public verification page.

---

## Key Features

- **Zero-Login Public Verification (`/verify/[uid]`)**: Mobile-first, high-contrast status badge (**ACTIVE** / **EXPIRED** / **REVOKED**), `noindex` meta tag, uniform layout & timing floor for unknown IDs, and automatic atomic scan counting.
- **Public Lookup Landing (`/`)**: Bilingual-ready copy architecture (`src/i18n/`) with manual Reference ID lookup.
- **Google OAuth + Strict Allowlist (`/login`, `/auth/callback`)**: Only emails present and active in `public.staff` may access the dashboard; unauthorized logins are immediately signed out and logged (`login_denied`).
- **Database-Generated Non-Guessable UIDs**: `HWMS-` + 8 random characters from an unambiguous 31-char alphabet (no `0/O/1/I/L`) using `pgcrypto` `gen_random_bytes` with rejection sampling and collision retry.
- **Derived Expiry**: `"expired"` is never stored; it is computed dynamically (`status = 'active' AND valid_until < today in Asia/Kolkata`) via `compute_shop_status` / `shops_with_status` with zero cron dependency.
- **Client-Side A4 PDF Letterpad (`pdf-lib` + `qrcode`)**: Zero server storage, B/W-legible anti-copy border and repeating microtext, QR code with High error correction, physical stamp/signature box, download blocked on revoked shops, and expiry warning dialog.
- **Client-Side CSV Export + Monthly Backup Reminder**: UTF-8 with BOM (Malayalam-safe in Excel), RFC 4180 escaping, spreadsheet formula-injection neutralization, Indian FY (Apr–Mar) quarter filters, audit-logged via `log_csv_export` RPC, plus a 1st-of-month reminder banner.
- **Super Admin Console (`/dashboard/admin`)**: Staff allowlist management, certificate revocation/reinstatement with confirmation & reason, filterable insert-only audit log viewer, and 24-hour/total scan anomaly detection.
- **₹0 Free-Tier Survival**: Built for Vercel Hobby + Supabase Free Tier with GitHub Actions keep-alive (`/api/keepalive`) to prevent Supabase auto-pause.

---

## Setup Guide

### 1. Create Supabase Project & Run Migrations

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and execute the migration files **in exact order**:
   1. `supabase/migrations/202612010001_initial_schema.sql`
   2. `supabase/migrations/202612010002_rls_and_rpcs.sql`
   3. `supabase/migrations/202612010003_triggers_and_audit.sql`
3. Edit `supabase/seed.sql` to replace `'admin@example.com'` with your initial Super Admin's real Google email address, then run it in the SQL Editor.

### 2. Enable Google OAuth & Redirect URLs

1. In Google Cloud Console, create an **OAuth 2.0 Client ID** (Web application).
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. In Supabase Dashboard → **Authentication → Providers → Google**, enable Google and paste your Client ID and Client Secret.
3. In Supabase Dashboard → **Authentication → URL Configuration**:
   - **Site URL**: `https://your-production-domain.vercel.app` (or `http://localhost:3000` for local dev)
   - **Redirect URLs**: add both:
     - `http://localhost:3000/auth/callback`
     - `https://your-production-domain.vercel.app/auth/callback`

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` for local development:

```bash
cp .env.example .env.local
```

Set the variables:

- `NEXT_PUBLIC_SUPABASE_URL` — from Supabase **Project Settings → API**
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase **Project Settings → API** (`anon` public key)
- `NEXT_PUBLIC_SITE_URL` — your full site origin without trailing slash (e.g. `https://pramanam.vercel.app`)
- `NEXT_PUBLIC_SCAN_TOTAL_THRESHOLD` (optional, default `50`)
- `NEXT_PUBLIC_SCAN_24H_THRESHOLD` (optional, default `15`)

> **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in client env vars; this app does not require it at runtime.

### 4. Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Deploy to Vercel (Free Tier)

1. Push this repository to GitHub.
2. Import the project in [vercel.com](https://vercel.com) (Hobby free tier).
3. Add the environment variables from `.env.example` in Vercel Project Settings.
4. Deploy and update `NEXT_PUBLIC_SITE_URL` + Supabase Redirect URLs to match your Vercel domain.

_(Cloudflare compatibility: App code uses standard Web APIs, `@supabase/ssr`, and Node `crypto`; static/security headers and `proxy.ts` edge-friendly rate limiting are self-contained without paid add-ons.)_

### 6. Configure Supabase Free-Tier Keep-Alive

Supabase pauses inactive free-tier projects after 7 days. This repo includes `.github/workflows/keepalive.yml` which pings `/api/keepalive` every 3 days (`cron: "0 6 */3 * *"`).

To activate it:

1. In your GitHub repository, go to **Settings → Secrets and variables → Actions → Variables**.
2. Create a repository variable named `SITE_URL` set to your deployed URL (e.g. `https://pramanam.vercel.app`).
3. Manually run **Actions → Supabase Free-Tier Keepalive → Run workflow** once to confirm HTTP 200.

---

## Customizing Letterhead, Legal Text, and Language

- **Letterhead, Logo, Contact & Legal Text**: Edit [`src/config/samathi.ts`](src/config/samathi.ts).
  - Update `organizationName`, `registrationLine`, `addressLine`, `contactLine`, and `legalClearanceParagraphs`.
  - To use a custom organization logo image in generated PDFs, place a PNG/JPG in `public/` (e.g. `public/samathi-logo.png`) and set `logoPublicPath: "/samathi-logo.png"`. When `null`, a monochrome vector seal emblem is drawn.
- **Adding Malayalam UI Translation**: Public-facing strings are structured in [`src/i18n/en.ts`](src/i18n/en.ts) and loaded via [`src/i18n/index.ts`](src/i18n/index.ts). Add `ml.ts` and register `"ml"` in `src/i18n/index.ts` to enable Malayalam UI switching.

---

## Testing & Verification

```bash
npm test         # Run Vitest unit tests (UID format, status derivation, CSV, FY quarters, rate limiter)
npm run typecheck
npm run lint
npm run build
```

To verify Row Level Security, immutable fields, creator/super_admin separation, and insert-only `audit_log` directly against Postgres, run [`supabase/tests/rls_verification.sql`](supabase/tests/rls_verification.sql) inside the Supabase SQL Editor (the script wraps all assertions in `BEGIN ... ROLLBACK`).

---

## Design Assumptions

1. **Timezone (`Asia/Kolkata`)**: Both `compute_shop_status` in PostgreSQL and `getTodayInIst` / `MonthlyBackupBanner` in TypeScript use `Asia/Kolkata` (IST) so expiry flips and the 1st-of-month backup reminder align with Kerala local dates rather than UTC midnight.
2. **PDF Fonts**: Client-side PDF generation uses `pdf-lib`'s standard WinAnsi Helvetica/Courier fonts (`toWinAnsiSafe` fallback prevents crashes on unexpected Unicode characters). To print Malayalam glyphs directly inside PDFs in the future, embed a custom TTF font such as Noto Sans Malayalam via `@pdf-lib/fontkit`.
3. **Free-Tier Rate Limiting**: `src/proxy.ts` enforces a bounded in-memory sliding window (`src/lib/rate-limit.ts`) per serverless isolate at ₹0 cost; on multi-instance serverless bursts, Vercel/Cloudflare free WAF rules can supplement it without code changes.
