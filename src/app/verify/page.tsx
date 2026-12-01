import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";
import { SamathiMark } from "@/components/public/SamathiMark";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { QrScannerButton } from "@/components/public/QrScannerButton";

export const metadata: Metadata = {
  title: `Scan & Verify Certificate | ${SAMATHI_CONFIG.appName}`,
  description: "Scan a Pramanam QR code or enter a Reference ID to verify live status.",
  robots: { index: false, follow: false },
};

export default function VerifyIndexPage() {
  const dict = getDictionary("en");

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f5f0] text-[#171c1a]">
      <header className="border-b border-[#171c1a]/10 bg-[#f7f5f0]">
        <div className="mx-auto max-w-xl px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <SamathiMark className="h-6 w-6 text-[#0f5e4d] shrink-0" />
            <div className="leading-tight">
              <span className="block text-sm font-medium text-[#171c1a]">
                {SAMATHI_CONFIG.organizationName}
              </span>
              <span className="block text-xs text-[#69726d]">
                {SAMATHI_CONFIG.appName} verification
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-8 space-y-6">
        <div className="rounded-2xl border border-[#171c1a]/10 bg-white p-6 shadow-[0_1px_2px_rgba(23,28,26,0.05)] space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-medium text-[#171c1a]">
              Instant certificate verification
            </h1>
            <p className="text-sm text-[#4a524e]">
              Use your device camera to scan the QR code on the letterpad, or enter the Reference ID
              manually.
            </p>
          </div>

          <QrScannerButton label="Open QR scanner" variant="primary" className="w-full" />

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-[#171c1a]/10" />
            <span className="flex-shrink mx-3 text-xs text-[#69726d]">or enter ID manually</span>
            <div className="flex-grow border-t border-[#171c1a]/10" />
          </div>

          <UidLookupForm
            label={dict.landing.lookupLabel}
            placeholder={dict.common.referenceIdPlaceholder}
            helpText={dict.landing.lookupHelp}
            buttonLabel={dict.common.verifyNow}
            invalidFormatError={dict.landing.invalidFormatError}
            showScanner={false}
          />
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#171c1a]/15 bg-white px-4 text-sm font-medium text-[#171c1a] hover:bg-[#efece6] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-[#4a524e]" strokeWidth={1.5} />
            {dict.common.backHome}
          </Link>
        </div>
      </main>
    </div>
  );
}
