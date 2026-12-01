import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import crypto from "crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { ShieldCheck, ArrowLeft, MapPin, User, Calendar, Building2, Hash } from "lucide-react";
import { StatusBadge } from "@/components/public/StatusBadge";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { QrScannerButton } from "@/components/public/QrScannerButton";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { formatDateIndian, getTodayInIst } from "@/lib/domain/status";
import type { PublicVerifiedShop } from "@/types/database";

export const metadata: Metadata = {
  title: `Certificate Verification | ${SAMATHI_CONFIG.appName}`,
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
    // Enforce a uniform minimum floor so invalid format vs missing UID have similar timing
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
      <div className="space-y-6">
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 sm:p-7 shadow-sm space-y-5">
          <StatusBadge status="invalid" label="NOT FOUND" size="lg" />

          <div className="text-center space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {dict.verify.notFoundTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-md mx-auto">
              {dict.verify.notFoundBody}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <UidLookupForm
              label="Check another Reference ID"
              placeholder={dict.common.referenceIdPlaceholder}
              helpText={dict.landing.lookupHelp}
              buttonLabel={dict.common.verifyNow}
              invalidFormatError={dict.landing.invalidFormatError}
            />
          </div>
        </div>
      </div>
    );
  }

  const statusLabel = dict.verify.statusLabels[shop.computed_status];
  const statusDescription = dict.verify.statusDescriptions[shop.computed_status];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 sm:p-7 shadow-sm space-y-6">
        <StatusBadge status={shop.computed_status} label={statusLabel} size="lg" />

        <p className="text-center text-sm sm:text-base font-semibold text-slate-800">
          {statusDescription}
        </p>

        <dl className="divide-y divide-slate-200 border-y border-slate-200">
          <div className="py-3.5 flex items-start gap-3">
            <Hash className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {dict.verify.fields.referenceId}
              </dt>
              <dd className="mt-0.5 font-mono text-lg font-extrabold text-slate-900 tracking-wider">
                {shop.uid}
              </dd>
            </div>
          </div>

          <div className="py-3.5 flex items-start gap-3">
            <Building2 className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {dict.verify.fields.shopName}
              </dt>
              <dd className="mt-0.5 text-lg font-bold text-slate-900 break-words">
                {shop.shop_name}
              </dd>
            </div>
          </div>

          <div className="py-3.5 flex items-start gap-3">
            <User className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {dict.verify.fields.ownerName}
              </dt>
              <dd className="mt-0.5 text-base font-semibold text-slate-900 break-words">
                {shop.owner_name}
              </dd>
            </div>
          </div>

          <div className="py-3.5 flex items-start gap-3">
            <MapPin className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {dict.verify.fields.ward}
                </dt>
                <dd className="mt-0.5 text-base font-semibold text-slate-900">{shop.ward}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {dict.verify.fields.address}
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-800 whitespace-pre-line break-words">
                  {shop.address}
                </dd>
              </div>
            </div>
          </div>

          <div className="py-3.5 flex items-start gap-3">
            <Calendar className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {dict.verify.fields.issueDate}
                </dt>
                <dd className="mt-0.5 text-base font-bold text-slate-900">
                  {formatDateIndian(shop.issue_date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {dict.verify.fields.validUntil}
                </dt>
                <dd className="mt-0.5 text-base font-bold text-slate-900">
                  {formatDateIndian(shop.valid_until)}
                </dd>
              </div>
            </div>
          </div>
        </dl>

        <p className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-xs font-medium text-slate-700 leading-relaxed">
          {dict.verify.physicalStampNote}
        </p>

        <div className="pt-2">
          <QrScannerButton
            label="Scan Another Certificate QR"
            variant="primary"
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage({ params }: { params: Promise<{ uid: string }> }) {
  const dict = getDictionary("en");

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <header className="bg-teal-800 text-white px-4 py-3.5 shadow-xs">
        <div className="mx-auto max-w-xl flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-teal-200 shrink-0" />
            <div className="leading-tight">
              <span className="block text-sm font-bold">{SAMATHI_CONFIG.organizationName}</span>
              <span className="block text-xs text-teal-200">
                {SAMATHI_CONFIG.appName} • Official Verification
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-6 sm:py-8">
        <Suspense
          fallback={
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 space-y-4 animate-pulse">
              <div className="h-16 rounded-2xl bg-slate-200" />
              <div className="h-6 w-2/3 mx-auto rounded bg-slate-200" />
              <div className="h-48 rounded bg-slate-100" />
            </div>
          }
        >
          <VerificationResult params={params} />
        </Suspense>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            {dict.common.backHome}
          </Link>
        </div>
      </main>
    </div>
  );
}
