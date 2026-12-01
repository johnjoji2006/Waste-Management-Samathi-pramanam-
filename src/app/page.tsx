import Link from "next/link";
import { ShieldCheck, QrCode, FileCheck2, LockKeyhole } from "lucide-react";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { getDictionary } from "@/i18n";

export default function HomePage() {
  const dict = getDictionary("en");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white font-bold">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold text-slate-900">
                {SAMATHI_CONFIG.appName}
              </span>
              <span className="block text-xs text-slate-600">
                {SAMATHI_CONFIG.organizationShortName}
              </span>
            </div>
          </Link>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 min-h-[44px]"
          >
            <LockKeyhole className="h-4 w-4 text-teal-700" />
            <span>{dict.common.staffLogin}</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <section className="bg-gradient-to-b from-teal-900 to-teal-800 text-white py-12 sm:py-16 px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-950/60 border border-teal-400/30 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-teal-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              {dict.landing.badge}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {dict.landing.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-teal-100 max-w-2xl mx-auto leading-relaxed">
              {dict.landing.heroSubtitle}
            </p>
          </div>

          <div className="mx-auto max-w-2xl mt-8 rounded-2xl bg-white p-5 sm:p-7 text-slate-900 shadow-xl border border-teal-700/20">
            <UidLookupForm
              label={dict.landing.lookupLabel}
              placeholder={dict.common.referenceIdPlaceholder}
              helpText={dict.landing.lookupHelp}
              buttonLabel={dict.common.verifyNow}
              invalidFormatError={dict.landing.invalidFormatError}
            />
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-14">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 text-center mb-8">
            {dict.landing.howItWorksTitle}
          </h2>
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 mb-1.5">{dict.landing.steps[0].title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {dict.landing.steps[0].description}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 mb-1.5">{dict.landing.steps[1].title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {dict.landing.steps[1].description}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                <QrCode className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 mb-1.5">{dict.landing.steps[2].title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {dict.landing.steps[2].description}
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 px-4 text-center text-xs text-slate-600">
        <p className="font-semibold text-slate-800">{SAMATHI_CONFIG.organizationName}</p>
        <p className="mt-1">{SAMATHI_CONFIG.registrationLine}</p>
      </footer>
    </div>
  );
}
