import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { SamathiMark } from "@/components/public/SamathiMark";

export const metadata: Metadata = {
  title: `Terms of Use | ${SAMATHI_CONFIG.organizationName}`,
  description: "Terms of Use for the Pramanam certificate verification portal.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1a1b21]">
      <header className="border-b border-[#e1e4ed] bg-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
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

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 sm:p-10 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1a3b8b]">
            Terms of Use
          </h1>
          <p className="text-sm text-[#444651] leading-relaxed">
            {SAMATHI_CONFIG.officialDisclaimer}
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#1a3b8b]">1. Authorized Access</h2>
            <p className="text-sm text-[#444651] leading-relaxed">
              Portal login is restricted to allowlisted staff of {SAMATHI_CONFIG.organizationName}{" "}
              and shop owners explicitly assigned by a Super Admin. Unauthorized login attempts are
              logged.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#1a3b8b]">
              2. Certificate Validity &amp; Revocation
            </h2>
            <p className="text-sm text-[#444651] leading-relaxed">
              A printed letterpad is valid only when its live status on this portal shows{" "}
              <strong>ACTIVE</strong> and it carries the Samathi&apos;s physical rubber seal and
              authorized signature. Expired or revoked certificates are invalid for clearance.
            </p>
          </section>
        </div>

        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e1e4ed] bg-white px-4 text-sm font-medium text-[#1a3b8b] hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Back to home
        </Link>
      </main>
    </div>
  );
}
