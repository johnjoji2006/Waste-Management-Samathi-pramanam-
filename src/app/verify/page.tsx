import Link from "next/link";
import type { Metadata } from "next";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";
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
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <header className="bg-teal-800 text-white px-4 py-3.5 shadow-xs">
        <div className="mx-auto max-w-xl flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-teal-200 shrink-0" />
            <div className="leading-tight">
              <span className="block text-sm font-bold">{SAMATHI_CONFIG.organizationName}</span>
              <span className="block text-xs text-teal-200">
                {SAMATHI_CONFIG.appName} • Instant Verification
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-8 space-y-6">
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Instant Certificate Verification
            </h1>
            <p className="text-sm text-slate-600">
              Use your device camera to scan the QR code on the letterpad, or enter the Reference ID
              manually.
            </p>
          </div>

          <QrScannerButton label="Open QR Scanner" variant="primary" className="w-full" />

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="flex-shrink mx-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              or enter ID manually
            </span>
            <div className="flex-grow border-t border-slate-200" />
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
