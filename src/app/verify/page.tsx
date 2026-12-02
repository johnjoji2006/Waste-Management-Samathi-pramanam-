import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";
import { SamathiMark } from "@/components/public/SamathiMark";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { QrScannerButton } from "@/components/public/QrScannerButton";

export const metadata: Metadata = {
  title: `Scan & Verify Certificate | ${SAMATHI_CONFIG.organizationName}`,
  description: "Scan a Pramanam QR code or enter a Reference ID to verify live status.",
  robots: { index: false, follow: false },
};

export default function VerifyIndexPage() {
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

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-8 space-y-6">
        <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-5">
          <div className="space-y-1.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1a3b8b]">
              Instant Certificate Verification
            </h1>
            <p className="text-sm text-[#444651]">
              Use your device camera to scan the QR code on the letterpad, or enter the Reference ID
              manually.
            </p>
          </div>

          <QrScannerButton label="Open QR Scanner" variant="primary" className="w-full" />

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-[#e1e4ed]" />
            <span className="flex-shrink mx-3 text-xs text-[#444651]">or enter ID manually</span>
            <div className="flex-grow border-t border-[#e1e4ed]" />
          </div>

          <UidLookupForm
            label="Certificate or Letterpad Reference ID"
            placeholder={dict.common.referenceIdPlaceholder}
            helpText={dict.landing.lookupHelp}
            buttonLabel="Verify Now"
            invalidFormatError={dict.landing.invalidFormatError}
            showScanner={false}
          />
        </div>

        <div className="text-center">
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
