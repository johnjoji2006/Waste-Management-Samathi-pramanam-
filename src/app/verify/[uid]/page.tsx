import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import crypto from "crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SamathiMark } from "@/components/public/SamathiMark";
import { VerifyHeader } from "@/components/public/VerifyHeader";
import { CertificateStamp } from "@/components/public/CertificateStamp";
import { DownloadCertificateButton } from "@/components/public/DownloadCertificateButton";
import { SAMATHI_CONFIG, getPublicSiteUrl } from "@/config/samathi";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { formatDateCertificate, getTodayInIst } from "@/lib/domain/status";
import type { ComputedShopStatus, PublicVerifiedShop } from "@/types/database";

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
      <div>
        <div
          role="status"
          aria-label="Invalid or not found certificate"
          className="rounded-[28px] border-2 border-[#e4c756] bg-[#cf0a0a] px-6 py-7 sm:px-8 text-white shadow-[0_6px_24px_rgba(0,0,0,0.08)] flex flex-col justify-between min-h-[560px]"
        >
          <div className="text-center">
            <h1 className="inline-block font-display text-lg sm:text-[19px] font-bold tracking-wide uppercase border-b-2 border-white pb-1">
              CERTIFICATE OF AUTHENTICITY
            </h1>
          </div>

          <div className="my-6 flex flex-col items-center">
            <div className="h-48 w-48 sm:h-52 sm:w-52 rounded-full bg-[#ff2a46] flex items-center justify-center">
              <svg
                viewBox="0 0 80 140"
                className="h-28 w-auto text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="27" y="10" width="26" height="82" rx="13" />
                <circle cx="40" cy="116" r="14" />
              </svg>
            </div>

            <div className="mt-6 -rotate-12 text-center font-display font-extrabold tracking-wide uppercase leading-none select-none">
              <span className="inline-block text-2xl sm:text-[28px] align-top mr-1">INVALID/</span>
              <span className="inline-block text-2xl sm:text-[28px] mt-3">NOT FOUND</span>
            </div>
          </div>

          <p className="text-center text-[11px] leading-snug text-white/95 font-medium">
            &ldquo;Verify that the URL in your browser is{" "}
            <span className="font-mono">{siteHost}/verify/&lt;UID&gt;</span>. If details do not
            match the printed letterpad, treat the document as invalid.&rdquo;
          </p>
        </div>

        <p className="mt-4 text-center text-sm font-bold text-[#1a1b21]">
          Verified live • Confirm details match the paper.
        </p>

        <div className="mt-4 flex justify-center">
          <Link
            href="/verify"
            className="h-11 px-8 rounded-full bg-[#e5e9f0] hover:bg-[#d8dee8] text-[#1a1b21] text-sm font-bold inline-flex items-center justify-center transition-colors"
          >
            Verify Another ID
          </Link>
        </div>
      </div>
    );
  }

  const statusMeta = STATUS_DISPLAY[shop.computed_status];

  return (
    <div>
      <div
        role="status"
        aria-label={`Certificate status: ${statusMeta.text}`}
        className="rounded-[28px] border-2 border-[#e4c756] bg-white px-6 py-7 sm:px-8 text-[#1a1b21] shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
      >
        <CertificateStamp status={shop.computed_status} />

        <div className="mt-3 text-center">
          <h1 className="inline-block font-display text-lg sm:text-[19px] font-bold tracking-wide uppercase text-[#1a3b8b] border-b-2 border-[#1a3b8b] pb-0.5">
            CERTIFICATE OF AUTHENTICITY
          </h1>
          <p className="mt-2.5 text-sm sm:text-base font-bold text-[#1a1b21] tabular-nums">
            Ref ID: <span className="font-mono">{shop.uid}</span>
          </p>
        </div>

        <dl className="mt-6 space-y-4 text-[15px] leading-snug">
          <div>
            <dt className="inline font-normal text-[#1a1b21]">Shop Name: </dt>
            <dd className="inline font-bold text-[#1a1b21] break-words">{shop.shop_name}</dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#1a1b21]">Owner Name: </dt>
            <dd className="inline font-bold text-[#1a1b21] break-words">{shop.owner_name}</dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#1a1b21]">Location: </dt>
            <dd className="inline font-bold text-[#1a1b21] break-words">{shop.ward}</dd>
            {shop.address && (
              <dd className="mt-0.5 text-xs text-[#444651] whitespace-pre-line break-words">
                {shop.address}
              </dd>
            )}
          </div>

          <div>
            <dt className="inline font-normal text-[#1a1b21]">Date of Issue: </dt>
            <dd className="inline font-bold text-[#1a1b21] tabular-nums">
              {formatDateCertificate(shop.issue_date)}
            </dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#1a1b21]">Valid Until: </dt>
            <dd className="inline font-bold text-[#1a1b21] tabular-nums">
              {formatDateCertificate(shop.valid_until)}
            </dd>
          </div>

          <div>
            <dt className="inline font-normal text-[#1a1b21]">Status: </dt>
            <dd className={`inline font-extrabold tracking-wide uppercase ${statusMeta.className}`}>
              {statusMeta.text}
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex justify-end">
          <div className="flex flex-col items-center">
            <SamathiMark className="h-20 w-20" />
            <span className="mt-1 text-sm font-bold text-[#1a1b21]">Issued by HWMS</span>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] leading-snug text-[#1a1b21]/85 font-medium">
          &ldquo;Verify that the URL in your browser is{" "}
          <span className="font-mono">{siteHost}/verify/&lt;UID&gt;</span>. If details do not match
          the printed letterpad, treat the document as invalid.&rdquo;
        </p>
      </div>

      <p className="mt-4 text-center text-sm font-bold text-[#1a1b21]">
        Verified live • Confirm details match the paper.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3.5">
        <Link
          href="/verify"
          className="h-11 rounded-full bg-[#e5e9f0] hover:bg-[#d8dee8] text-[#1a1b21] text-sm font-bold inline-flex items-center justify-center transition-colors"
        >
          Verify Another ID
        </Link>
        <DownloadCertificateButton shop={shop} />
      </div>
    </div>
  );
}

export default function VerifyPage({ params }: { params: Promise<{ uid: string }> }) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1a1b21]">
      <VerifyHeader />

      <main className="flex-1 mx-auto w-full max-w-md px-4 py-5 sm:py-7">
        <Suspense
          fallback={
            <div className="rounded-[28px] border-2 border-[#e4c756] bg-white p-8 space-y-5 animate-pulse">
              <div className="h-24 w-44 mx-auto rounded-xl bg-slate-100" />
              <div className="h-6 w-3/4 mx-auto rounded bg-slate-100" />
              <div className="space-y-3 pt-4">
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
                <div className="h-4 w-3/5 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          }
        >
          <VerificationResult params={params} />
        </Suspense>
      </main>
    </div>
  );
}
