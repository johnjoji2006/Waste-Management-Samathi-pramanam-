import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink, MapPin, Calendar, User, Building2, Hash } from "lucide-react";
import { getPortalSessionState } from "@/lib/supabase/auth";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { formatDateIndian } from "@/lib/domain/status";
import { SamathiMark } from "@/components/public/SamathiMark";
import { StatusBadge } from "@/components/public/StatusBadge";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { DownloadLetterpadButton } from "@/components/pdf/DownloadLetterpadButton";

export const metadata: Metadata = {
  title: `Shop Portal | ${SAMATHI_CONFIG.organizationName}`,
  robots: { index: false, follow: false },
};

async function ShopPortalContent() {
  const portal = await getPortalSessionState();

  if (portal.status === "unauthenticated") {
    redirect("/login");
  }
  if (portal.status === "staff") {
    redirect("/dashboard");
  }
  if (portal.status === "denied") {
    redirect("/login?error=denied");
  }

  const { email, shops } = portal;

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1a1b21]">
      <header className="border-b border-[#e1e4ed] bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <SamathiMark className="h-9 w-9 shrink-0" />
            <div className="leading-tight truncate">
              <span className="block text-sm font-semibold text-[#1a3b8b] truncate">
                {SAMATHI_CONFIG.organizationName}
              </span>
              <span className="block font-mono text-[11px] text-[#444651]">
                Shop Portal · {SAMATHI_CONFIG.registrationNo}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#444651]">{email}</span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1a3b8b]">
            Your Registered Certificates
          </h1>
          <p className="text-sm text-[#444651] mt-1">
            View live clearance status and download your official Samathi A4 PDF letterpad.
          </p>
        </div>

        <div className="space-y-5">
          {shops.map((shop) => (
            <div
              key={shop.id}
              className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e1e4ed] bg-[#f8fafc] px-3 py-1 font-mono text-sm font-semibold text-[#1a3b8b] tabular-nums">
                      <Hash className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {shop.uid}
                    </span>
                    <StatusBadge status={shop.computed_status} label={shop.computed_status} />
                  </div>
                  <h2 className="text-xl font-semibold text-[#1a1b21] flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#1a3b8b] shrink-0" strokeWidth={1.75} />
                    <span>{shop.shop_name}</span>
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <DownloadLetterpadButton shop={shop} />
                  <Link
                    href={`/verify/${encodeURIComponent(shop.uid)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-[#e1e4ed] bg-white px-4 text-sm font-medium text-[#1a3b8b] hover:bg-slate-50 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                    <span>Public verify</span>
                  </Link>
                </div>
              </div>

              {shop.status === "revoked" && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
                >
                  <p className="font-semibold">This certificate has been revoked</p>
                  <p className="mt-1">
                    Reason: {shop.revoked_reason || "Not specified"}{" "}
                    {shop.revoked_at ? `(${formatDateIndian(shop.revoked_at)})` : ""}
                  </p>
                </div>
              )}

              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#e1e4ed] pt-4 text-sm">
                <div className="flex items-start gap-2">
                  <User className="h-4 w-4 text-[#1a3b8b] mt-0.5 shrink-0" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748b]">Owner</dt>
                    <dd className="font-medium text-[#1a1b21]">{shop.owner_name}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-[#1a3b8b] mt-0.5 shrink-0" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748b]">Ward / Address</dt>
                    <dd className="font-medium text-[#1a1b21]">{shop.ward}</dd>
                    <dd className="text-xs text-[#444651] mt-0.5">{shop.address}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-[#1a3b8b] mt-0.5 shrink-0" strokeWidth={1.75} />
                  <div>
                    <dt className="text-xs text-[#64748b]">Validity period</dt>
                    <dd className="font-medium text-[#1a1b21] tabular-nums">
                      {formatDateIndian(shop.issue_date)} → {formatDateIndian(shop.valid_until)}
                    </dd>
                  </div>
                </div>

                <div>
                  <dt className="text-xs text-[#64748b]">Verification scans</dt>
                  <dd className="font-mono text-base font-semibold text-[#1a3b8b] tabular-nums">
                    {shop.scan_count}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        <p className="text-xs text-[#64748b]">
          Need to renew validity or update shop details? Contact the Samathi office (
          {SAMATHI_CONFIG.phones[0]}).
        </p>
      </main>
    </div>
  );
}

export default function ShopPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] p-6">
          <div className="mx-auto max-w-5xl h-16 rounded-xl bg-white border border-[#e1e4ed] mb-6" />
          <div className="mx-auto max-w-5xl h-64 rounded-2xl bg-white border border-[#e1e4ed]" />
        </div>
      }
    >
      <ShopPortalContent />
    </Suspense>
  );
}
