import Link from "next/link";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { SamathiMark } from "@/components/public/SamathiMark";
import { LetterpadSpecimen } from "@/components/public/LetterpadSpecimen";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";

export default function HomePage() {
  const dict = getDictionary("en");

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f5f0] text-[#171c1a]">
      {/* Quiet header */}
      <header className="border-b border-[#171c1a]/10 bg-[#f7f5f0]">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <SamathiMark className="h-7 w-7 text-[#0f5e4d]" />
            <span className="text-base font-medium tracking-tight text-[#171c1a]">
              {SAMATHI_CONFIG.appName}
            </span>
          </Link>

          <div className="flex items-center gap-6">
            <Link
              href="/verify"
              className="hidden sm:inline-block text-sm text-[#4a524e] hover:text-[#171c1a] transition-colors"
            >
              Scanner
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium text-[#0f5e4d] hover:text-[#0b4a3c] transition-colors"
            >
              {dict.common.staffLogin}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Asymmetric Split Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-12 sm:py-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-sm font-medium text-[#0f5e4d]">
                {SAMATHI_CONFIG.organizationName}
              </p>

              <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.02em] leading-[1.08] text-[#171c1a]">
                {dict.landing.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-[#4a524e] max-w-xl leading-relaxed">
                {dict.landing.heroSubtitle}
              </p>

              <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(23,28,26,0.05)] max-w-xl">
                <UidLookupForm
                  label={dict.landing.lookupLabel}
                  placeholder={dict.common.referenceIdPlaceholder}
                  helpText={dict.landing.lookupHelp}
                  buttonLabel={dict.common.verifyNow}
                  invalidFormatError={dict.landing.invalidFormatError}
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <LetterpadSpecimen />
            </div>
          </div>
        </section>

        {/* Ledger-style 3-step verification flow */}
        <section className="border-t border-[#171c1a]/10 bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-xl sm:text-2xl font-medium text-[#171c1a] mb-8">
              {dict.landing.howItWorksTitle}
            </h2>
            <div className="grid gap-8 sm:grid-cols-3 border-t border-[#171c1a]/10 pt-8">
              {dict.landing.steps.map((step, idx) => (
                <div key={step.title} className="space-y-2">
                  <span className="font-mono text-xs text-[#69726d] tabular-nums">0{idx + 1}</span>
                  <h3 className="text-base font-medium text-[#171c1a]">{step.title}</h3>
                  <p className="text-sm text-[#4a524e] leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#171c1a]/10 bg-[#f7f5f0] py-6 px-6">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#69726d]">
          <p className="font-medium text-[#171c1a]">{SAMATHI_CONFIG.organizationName}</p>
          <p>{SAMATHI_CONFIG.registrationLine}</p>
        </div>
      </footer>
    </div>
  );
}
