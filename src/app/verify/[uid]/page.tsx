import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import crypto from "crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SamithiMark } from "@/components/public/SamithiMark";
import { VerifyHeader } from "@/components/public/VerifyHeader";
import { CertificateStamp } from "@/components/public/CertificateStamp";
import { DownloadCertificateButton } from "@/components/public/DownloadCertificateButton";
import { SAMITHI_CONFIG, getPublicSiteUrl } from "@/config/samithi";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { formatDateCertificate, getTodayInIst } from "@/lib/domain/status";
import type { ComputedShopStatus, PublicVerifiedShop } from "@/types/database";

export const metadata: Metadata = {
  title: `Certificate Verification | ${SAMITHI_CONFIG.organizationName}`,
  description: "Official public verification for Hygiene Waste Management Samithi letterpads.",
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

const STATUS_DISPLAY: Record<ComputedShopStatus, { text: string; className: string }> = {
  active: {
    text: "VERIFIED & ACTIVE",
    className: "text-[#16a34a]",
  },
  expired: {
    text: "EXPIRED",
    className: "text-[#df790a]",
  },
  revoked: {
    text: "REVOKED",
    className: "text-[#dc1f1f]",
  },
};

async function VerificationResult({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  const shop = await fetchVerifiedShop(uid);
  const siteHost = getPublicSiteUrl().replace(/^https?:\/\//, "");

  if (!shop) {
    return (
      <div className="flex-1 flex flex-col">
        <div
          role="status"
          aria-label="Invalid or not found certificate"
          className="flex-1 rounded-[24px] sm:rounded-[28px] border-2 border-[#e4c756] bg-[#cf0a0a] px-5 py-5 sm:px-10 sm:py-7 text-white shadow-[0_6px_24px_rgba(0,0,0,0.08)] flex flex-col justify-between"
        >
          <div className="text-center">
            <h1 className="inline-block font-display text-base sm:text-xl md:text-2xl font-bold tracking-wide uppercase border-b-2 border-white pb-1">
              CERTIFICATE OF AUTHENTICITY
            </h1>
          </div>

          <div className="my-3 sm:my-4 flex flex-col items-center justify-center">
            <div className="h-32 w-32 sm:h-44 sm:w-44 md:h-48 md:w-48 rounded-full bg-[#ff2a46] flex items-center justify-center">
              <svg
                viewBox="0 0 80 140"
                className="h-20 sm:h-24 md:h-28 w-auto text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="27" y="10" width="26" height="82" rx="13" />
                <circle cx="40" cy="116" r="14" />
              </svg>
            </div>

            <div className="mt-4 sm:mt-6 -rotate-12 text-center font-display font-extrabold tracking-wide uppercase leading-none select-none">
              <span className="inline-block text-xl sm:text-3xl align-top mr-1">INVALID/</span>
              <span className="inline-block text-xl sm:text-3xl mt-2.5">NOT FOUND</span>
            </div>
          </div>

          <p className="text-center text-[11px] sm:text-xs leading-snug text-white/95 font-medium max-w-lg mx-auto">
            &ldquo;Verify that the URL in your browser is{" "}
            <span className="font-mono">{siteHost}/verify/&lt;UID&gt;</span>. If details do not
            match the printed letterpad, treat the document as invalid.&rdquo;
          </p>
        </div>

        <div className="shrink-0 pt-2.5 sm:pt-3.5">
          <p className="text-center text-xs sm:text-sm font-bold text-[#1a1b21]">
            Verified live • Confirm details match the paper.
          </p>

          <div className="mt-2.5 sm:mt-3 flex justify-center">
            <Link
              href="/verify"
              className="h-10 sm:h-11 px-8 rounded-full bg-[#e5e9f0] hover:bg-[#d8dee8] text-[#1a1b21] text-xs sm:text-sm font-bold inline-flex items-center justify-center transition-colors"
            >
              Verify Another ID
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusMeta = STATUS_DISPLAY[shop.computed_status];

  return (
    <div className="flex-1 flex flex-col">
      <div
        role="status"
        aria-label={`Certificate status: ${statusMeta.text}`}
        className="flex-1 rounded-[24px] sm:rounded-[28px] border-2 border-[#e4c756] bg-white px-5 py-5 sm:px-8 sm:py-7 md:px-10 md:py-8 text-[#1a1b21] shadow-[0_4px_20px_rgba(0,0,0,0.05)] flex flex-col justify-between"
      >
        <div className="space-y-4 sm:space-y-6 md:space-y-7">
          <CertificateStamp status={shop.computed_status} />

          <div className="text-center">
            <h1 className="inline-block font-display text-base sm:text-xl md:text-2xl font-bold tracking-wide uppercase text-[#1a3b8b] border-b-2 border-[#1a3b8b] pb-0.5">
              CERTIFICATE OF AUTHENTICITY
            </h1>
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm md:text-base font-bold text-[#1a1b21] tabular-nums">
              Ref ID: <span className="font-mono">{shop.uid}</span>
            </p>
          </div>
        </div>

        <dl className="mx-auto w-full max-w-4xl mt-5 mb-3 sm:mt-7 sm:mb-4 lg:mt-9 lg:mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-2 sm:gap-y-3.5 sm:gap-x-8 lg:gap-x-10 lg:gap-y-5 text-[13.5px] sm:text-base lg:text-[17px] leading-snug">
          <div className="min-w-0">
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Shop Name: </dt>
            <dd className="inline font-bold text-[#1a1b21] [overflow-wrap:anywhere]">
              {shop.shop_name}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Owner Name: </dt>
            <dd className="inline font-bold text-[#1a1b21] [overflow-wrap:anywhere]">
              {shop.owner_name}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Location: </dt>
            <dd className="inline font-bold text-[#1a1b21] [overflow-wrap:anywhere]">
              {shop.ward}
            </dd>
            {shop.address && (
              <dd className="mt-0.5 text-xs sm:text-[13px] text-[#444651] whitespace-pre-line [overflow-wrap:anywhere]">
                {shop.address}
              </dd>
            )}
          </div>

          <div>
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Date of Issue: </dt>
            <dd className="inline font-bold text-[#1a1b21] tabular-nums">
              {formatDateCertificate(shop.issue_date)}
            </dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Valid Until: </dt>
            <dd className="inline font-bold text-[#1a1b21] tabular-nums">
              {formatDateCertificate(shop.valid_until)}
            </dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#444651] md:text-[#1a1b21]">Status: </dt>
            <dd className={`inline font-extrabold tracking-wide uppercase ${statusMeta.className}`}>
              {statusMeta.text}
            </dd>
          </div>
        </dl>

        <div className="space-y-2 sm:space-y-3">
          <div className="flex justify-end">
            <div className="flex flex-col items-center">
              <SamithiMark
                className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20"
                sizes="80px"
              />
              <span className="mt-0.5 text-xs sm:text-sm font-bold text-[#1a1b21]">
                Issued by HWMS
              </span>
            </div>
          </div>

          <p className="text-center text-[10.5px] sm:text-xs leading-snug text-[#1a1b21]/85 font-medium max-w-xl mx-auto">
            &ldquo;Verify that the URL in your browser is{" "}
            <span className="font-mono">{siteHost}/verify/&lt;UID&gt;</span>. If details do not
            match the printed letterpad, treat the document as invalid.&rdquo;
          </p>
        </div>
      </div>

      <div className="shrink-0 pt-2.5 sm:pt-3.5">
        <p className="text-center text-xs sm:text-sm font-bold text-[#1a1b21]">
          Verified live • Confirm details match the paper.
        </p>

        <div className="mt-2.5 sm:mt-3 grid grid-cols-2 gap-3 sm:gap-4 max-w-lg mx-auto w-full">
          <Link
            href="/verify"
            className="h-10 sm:h-11 rounded-full bg-[#e5e9f0] hover:bg-[#d8dee8] text-[#1a1b21] text-xs sm:text-sm font-bold inline-flex items-center justify-center transition-colors"
          >
            Verify Another ID
          </Link>
          <DownloadCertificateButton shop={shop} />
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage({ params }: { params: Promise<{ uid: string }> }) {
  return (
    <div className="min-h-dvh flex flex-col bg-white text-[#1a1b21]">
      <VerifyHeader />

      <main className="flex-1 w-full px-3 sm:px-6 lg:px-8 py-2.5 sm:py-4 flex flex-col">
        <Suspense
          fallback={
            <div className="flex-1 rounded-[24px] sm:rounded-[28px] border-2 border-[#e4c756] bg-white p-5 sm:p-8 flex flex-col justify-between animate-pulse">
              <div className="space-y-4 sm:space-y-6 md:space-y-7">
                <div className="h-20 sm:h-24 md:h-[108px] w-[136px] sm:w-[170px] md:w-[186px] mx-auto rounded-xl bg-slate-100" />
                <div className="h-6 w-2/3 mx-auto rounded bg-slate-100" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                <div className="h-4 w-3/4 rounded bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-4 w-full md:col-span-2 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
              </div>
              <div className="h-16 w-20 ml-auto rounded-full bg-slate-100" />
            </div>
          }
        >
          <VerificationResult params={params} />
        </Suspense>
      </main>
    </div>
  );
}
