import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import crypto from "crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, MapPin, User, Calendar, Building2, Hash } from "lucide-react";
import { StatusBadge } from "@/components/public/StatusBadge";
import { SamathiMark } from "@/components/public/SamathiMark";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { QrScannerButton } from "@/components/public/QrScannerButton";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { formatDateIndian, getTodayInIst } from "@/lib/domain/status";
import type { PublicVerifiedShop } from "@/types/database";

export const metadata: Metadata = {
  title: `Certificate Verification | ${SAMATHI_CONFIG.organizationName}`,
  description: "Official public verification for Hygiene Waste Management Samathi letterpads.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function computeCoarseVisitorHash(): Promise<string | null> {
  try {
    const hdrs = await headers();
    const forwardedFor = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ua = hdrs.get("user-agent") ?? "unknown";
    const dayBucket = getTodayInIst();
    return crypto
      .createHash("sha256")
      .update(`${dayBucket}|${forwardedFor}|${ua}`)
      .digest("hex")
      .slice(0, 32);
  } catch {
    return null;
  }
}

async function fetchVerifiedShop(rawUid: string): Promise<PublicVerifiedShop | null> {
  const startedAt = Date.now();
  const cleanUid = normalizeUid(decodeURIComponent(rawUid));
  let result: PublicVerifiedShop | null = null;

  try {
    if (isValidUidFormat(cleanUid)) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (url && anonKey) {
        const supabase = createSupabaseClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const visitorHash = await computeCoarseVisitorHash();
        const { data, error } = await supabase.rpc("verify_shop", {
          p_uid: cleanUid,
          p_visitor_hash: visitorHash,
        });

        if (!error && Array.isArray(data) && data.length > 0) {
          result = data[0] as PublicVerifiedShop;
        }
      }
    }
  } finally {
    const elapsed = Date.now() - startedAt;
    if (elapsed < 120) {
      await sleep(120 - elapsed);
    }
  }

  return result;
}

async function VerificationResult({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  const dict = getDictionary("en");
  const shop = await fetchVerifiedShop(uid);

  if (!shop) {
    return (
      <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5">
        <StatusBadge status="invalid" label="NOT FOUND" size="lg" />

        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold text-[#1a3b8b]">
            {dict.verify.notFoundTitle}
          </h1>
          <p className="text-sm text-[#444651] leading-relaxed">{dict.verify.notFoundBody}</p>
        </div>

        <div className="pt-4 border-t border-[#e1e4ed]">
          <UidLookupForm
            label="Check another Reference ID"
            placeholder={dict.common.referenceIdPlaceholder}
            helpText={dict.landing.lookupHelp}
            buttonLabel="Verify Now"
            invalidFormatError={dict.landing.invalidFormatError}
          />
        </div>
      </div>
    );
  }

  const statusLabel = dict.verify.statusLabels[shop.computed_status];
  const statusDescription = dict.verify.statusDescriptions[shop.computed_status];

  return (
    <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5">
      <StatusBadge status={shop.computed_status} label={statusLabel} size="lg" />

      <p className="text-sm font-medium text-[#1a1b21]">{statusDescription}</p>

      <dl className="divide-y divide-[#e1e4ed] border-y border-[#e1e4ed]">
        <div className="py-3.5 flex items-start gap-3">
          <Hash
            className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            <dt className="text-xs text-[#444651]">{dict.verify.fields.referenceId}</dt>
            <dd className="mt-0.5 font-mono text-base font-semibold text-[#1a3b8b] tracking-wider tabular-nums">
              {shop.uid}
            </dd>
          </div>
        </div>

        <div className="py-3.5 flex items-start gap-3">
          <Building2
            className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            <dt className="text-xs text-[#444651]">{dict.verify.fields.shopName}</dt>
            <dd className="mt-0.5 text-base font-semibold text-[#1a1b21] break-words">
              {shop.shop_name}
            </dd>
          </div>
        </div>

        <div className="py-3.5 flex items-start gap-3">
          <User
            className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            <dt className="text-xs text-[#444651]">{dict.verify.fields.ownerName}</dt>
            <dd className="mt-0.5 text-sm font-medium text-[#1a1b21] break-words">
              {shop.owner_name}
            </dd>
          </div>
        </div>

        <div className="py-3.5 flex items-start gap-3">
          <MapPin
            className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <dt className="text-xs text-[#444651]">{dict.verify.fields.ward}</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#1a1b21]">{shop.ward}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#444651]">{dict.verify.fields.address}</dt>
              <dd className="mt-0.5 text-sm text-[#444651] whitespace-pre-line break-words">
                {shop.address}
              </dd>
            </div>
          </div>
        </div>

        <div className="py-3.5 flex items-start gap-3">
          <Calendar
            className="h-4 w-4 text-[#1a3b8b] shrink-0 mt-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex-1 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-[#444651]">{dict.verify.fields.issueDate}</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#1a1b21] tabular-nums">
                {formatDateIndian(shop.issue_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#444651]">{dict.verify.fields.validUntil}</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#1a1b21] tabular-nums">
                {formatDateIndian(shop.valid_until)}
              </dd>
            </div>
          </div>
        </div>
      </dl>

      <p className="rounded-xl bg-[#f8fafc] border border-[#e1e4ed] px-4 py-3 text-xs text-[#444651] leading-relaxed">
        {dict.verify.physicalStampNote}
      </p>

      <div className="pt-1">
        <QrScannerButton label="Scan Another Certificate QR" variant="primary" className="w-full" />
      </div>
    </div>
  );
}

export default function VerifyPage({ params }: { params: Promise<{ uid: string }> }) {
  const dict = getDictionary("en");

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1a1b21]">
      <header className="border-b border-[#e1e4ed] bg-white">
        <div className="mx-auto max-w-xl px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <SamathiMark className="h-9 w-9 shrink-0" />
            <div className="leading-tight">
              <span className="block text-sm font-semibold text-[#1a3b8b]">
                {SAMATHI_CONFIG.organizationName}
              </span>
              <span className="block font-mono text-xs text-[#444651]">
                Reg. No: {SAMATHI_CONFIG.registrationNo}
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-6 sm:py-8">
        <Suspense
          fallback={
            <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 space-y-4">
              <div className="h-16 rounded-xl bg-slate-100" />
              <div className="h-5 w-2/3 rounded bg-slate-100" />
              <div className="h-48 rounded-lg bg-[#f8fafc]" />
            </div>
          }
        >
          <VerificationResult params={params} />
        </Suspense>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e1e4ed] bg-white px-4 text-sm font-medium text-[#1a3b8b] hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            {dict.common.backHome}
          </Link>
        </div>
      </main>
    </div>
  );
}
