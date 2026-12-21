import Link from "next/link";
import { Phone, Mail, MapPin, ExternalLink } from "lucide-react";
import { SamithiMark } from "@/components/public/SamithiMark";
import { UidLookupForm } from "@/components/public/UidLookupForm";
import { LetterpadSpecimen } from "@/components/public/LetterpadSpecimen";
import { ContactInquiryForm } from "@/components/public/ContactInquiryForm";
import { SAMITHI_CONFIG } from "@/config/samithi";

export default function HomePage() {
  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1a1b21]">
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e1e4ed] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <SamithiMark className="h-10 w-10 shrink-0" />
            <div className="leading-tight truncate">
              <span className="block text-sm sm:text-base font-semibold text-[#1a3b8b] truncate">
                {SAMITHI_CONFIG.organizationName}
              </span>
              <span className="block font-mono text-xs font-medium text-[#444651]">
                Reg. No: {SAMITHI_CONFIG.registrationNo}
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-xs font-semibold text-[#1a1b21]"
          >
            <a href="#top" className="pb-1 hover:text-[#1a3b8b] transition-colors">
              Home
            </a>
            <a href="#verify" className="pb-1 hover:text-[#1a3b8b] transition-colors">
              Verify Certificate
            </a>
            <a href="#about" className="pb-1 hover:text-[#1a3b8b] transition-colors">
              About Samithi
            </a>
            <a href="#contact" className="pb-1 hover:text-[#1a3b8b] transition-colors">
              Contact
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Institutional Hero + Layered Blue & Green Wave */}
        <section className="relative bg-[#fefefe] overflow-hidden">
          <div className="mx-auto max-w-6xl px-6 sm:px-10 pt-12 pb-20 sm:pt-16 sm:pb-24 grid gap-10 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="h-1 w-12 rounded-full bg-[#76c043]" aria-hidden="true" />
              <h1 className="font-display text-3xl sm:text-[44px] font-bold tracking-[-0.02em] leading-[1.15] text-[#1a3b8b]">
                {SAMITHI_CONFIG.organizationName}
              </h1>
              <p className="text-base sm:text-[17px] text-[#444651]">{SAMITHI_CONFIG.tagline}</p>
            </div>

            <div className="md:col-span-5 flex justify-center md:justify-end">
              <SamithiMark
                className="h-56 w-56 sm:h-72 sm:w-72"
                sizes="(max-width: 640px) 224px, 288px"
              />
            </div>
          </div>

          {/* Layered Navy (#1A3B8B) & Green (#76C043) Wave Divider */}
          <div className="w-full leading-none pointer-events-none select-none" aria-hidden="true">
            <svg
              viewBox="0 0 1440 96"
              preserveAspectRatio="none"
              className="w-full h-14 sm:h-24 block"
            >
              <path
                d="M0,24 C320,84 620,68 940,36 C1180,12 1340,18 1440,32 L1440,96 L0,96 Z"
                fill="#1a3b8b"
              />
              <path
                d="M0,48 C360,82 720,76 1060,44 C1240,28 1360,34 1440,44 L1440,96 L0,96 Z"
                fill="#76c043"
                fillOpacity="0.9"
              />
              <path
                d="M0,64 C380,92 780,82 1140,56 C1290,46 1380,50 1440,58 L1440,96 L0,96 Z"
                fill="#f8fafc"
              />
            </svg>
          </div>
        </section>

        {/* 3. Official Certificate & Letterpad Verification */}
        <section id="verify" className="border-b border-[#e1e4ed] bg-[#f8fafc] py-14 sm:py-16 px-4">
          <div className="mx-auto max-w-4xl space-y-8">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <h2 className="font-display text-3xl sm:text-[40px] font-bold tracking-[-0.02em] leading-[1.18] text-[#1a3b8b]">
                Official Certificate &amp; Letterpad Verification
              </h2>
              <p className="text-sm sm:text-base text-[#444651] leading-relaxed">
                Verify the authenticity of waste collection clearance certificates and authorized
                letterpads issued to establishments by the Samithi.
              </p>
            </div>

            <div className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <UidLookupForm
                label="Certificate or Letterpad Reference ID"
                placeholder="Enter Reference ID (e.g., HWMS-8K9P2X4M)"
                helpText="Inspectors: enter the code printed beneath the document QR code."
                buttonLabel="Verify Now"
                invalidFormatError="Please enter a valid Reference ID in the format HWMS-XXXXXXXX."
                showScanner
                showFieldVerificationInfo
              />
            </div>
          </div>
        </section>

        {/* 4. About the Samithi */}
        <section id="about" className="py-12 sm:py-16 px-4">
          <div className="mx-auto max-w-5xl rounded-[20px] border border-[#e1e4ed] bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(0,0,0,0.05)] grid gap-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7 space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1a3b8b]">
                About the Samithi
              </h2>
              <div className="space-y-3 text-sm sm:text-base text-[#444651] leading-relaxed">
                <p>
                  <strong className="font-semibold text-[#1a1b21]">
                    Hygiene Waste Management Samithi
                  </strong>{" "}
                  is an agency authorized by the Kottayam District Suchitwa Mission, Kerala, and
                  empanelled by the District Level Monitoring Committee (DLMC).
                </p>
                <p>
                  We collect and manage{" "}
                  <strong className="font-semibold text-[#1a1b21]">
                    poultry waste, fish-cutting waste, and slaughter waste
                  </strong>
                  , ensuring responsible waste handling and contributing to a cleaner and healthier
                  environment.
                </p>
                <p>
                  Our organization also holds a valid{" "}
                  <strong className="font-semibold text-[#1a1b21]">
                    Kottayam Municipality Licence
                  </strong>
                  .
                </p>
              </div>

              <div className="rounded-xl border border-[#e1e4ed] bg-[#f8fafc] px-4 py-3 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1a3b8b]">
                  Official Registration
                </p>
                <p className="font-mono text-xs sm:text-sm font-medium text-[#1a1b21]">
                  {SAMITHI_CONFIG.registrationNo} • Kottayam • Kerala
                </p>
              </div>
            </div>

            <div className="md:col-span-5">
              <LetterpadSpecimen />
            </div>
          </div>
        </section>

        {/* 5. Contact Section */}
        <section id="contact" className="py-10 sm:py-14 px-4">
          <div className="mx-auto max-w-5xl space-y-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1a3b8b] text-center">
              Contact
            </h2>

            <div className="grid gap-8 md:grid-cols-2 items-start">
              {/* Left: Embedded Google Map & Deep Navy Address Card */}
              <div className="rounded-[20px] border border-[#e1e4ed] bg-white overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                <div className="h-56 sm:h-60 w-full bg-[#eef2ff] border-b border-[#e1e4ed]">
                  <iframe
                    title="Hygiene Waste Management Samithi — Girly Tower, Star Junction, Kottayam"
                    src={SAMITHI_CONFIG.googleMapsEmbedUrl}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>

                <div className="bg-[#1a3b8b] p-6 text-white space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                      <MapPin className="h-4 w-4 text-white" strokeWidth={1.75} />
                    </span>
                    <h3 className="font-display text-lg font-semibold">Our Address</h3>
                  </div>
                  <p className="text-sm text-[#dbe1ff] leading-relaxed">
                    {SAMITHI_CONFIG.addressCardLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </p>
                  <a
                    href={SAMITHI_CONFIG.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white underline underline-offset-4 hover:text-[#eaf7df]"
                  >
                    <span>View on Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                </div>
              </div>

              {/* Right: Phone, Email & Quick Inquiry Form */}
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1a3b8b] text-white shrink-0">
                      <Phone className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <p className="text-sm sm:text-base font-semibold text-[#1a3b8b] tabular-nums">
                      {SAMITHI_CONFIG.phones.join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1a3b8b] text-white shrink-0">
                      <Mail className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <a
                      href={`mailto:${SAMITHI_CONFIG.email}`}
                      className="text-sm sm:text-base font-semibold text-[#1a3b8b] hover:underline"
                    >
                      {SAMITHI_CONFIG.email}
                    </a>
                  </div>
                </div>

                <ContactInquiryForm />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Conventional Institutional Footer */}
      <footer className="bg-[#1a3b8b] border-t-4 border-[#76c043] text-white">
        <div className="mx-auto max-w-7xl px-6 py-10 grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-white p-1 flex items-center justify-center shrink-0">
                <SamithiMark className="h-10 w-10" />
              </div>
              <div className="leading-tight">
                <p className="text-base font-semibold text-white">
                  {SAMITHI_CONFIG.organizationName}
                </p>
                <p className="font-mono text-xs text-[#dbe1ff]">
                  Reg. No: {SAMITHI_CONFIG.registrationNo}
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#dbe1ff] leading-relaxed">
              {SAMITHI_CONFIG.addressLine} • Helpline: {SAMITHI_CONFIG.phones[0]} • Email:{" "}
              {SAMITHI_CONFIG.verifyEmail}
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#dbe1ff]">
              <li>
                <a href="#top" className="hover:text-white transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#verify" className="hover:text-white transition-colors">
                  Verify Certificate
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-white transition-colors">
                  About Samithi
                </a>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Official Disclaimer
            </h3>
            <p className="text-xs sm:text-sm text-[#dbe1ff] leading-relaxed">
              {SAMITHI_CONFIG.officialDisclaimer}
            </p>
            <div className="pt-1">
              <Link
                href="/login"
                className="text-xs sm:text-sm text-[#dbe1ff] hover:text-white underline underline-offset-4 transition-colors"
              >
                Staff Portal Access
              </Link>
            </div>
          </div>
        </div>

        <div className="bg-[#112966] border-t border-white/15 py-4 px-6">
          <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#dbe1ff]">
            <p>© 2026 {SAMITHI_CONFIG.organizationName}. All Rights Reserved.</p>
            <p>
              Designed and developed by{" "}
              <a
                href="https://athlogix.in"
                target="_blank"
                rel="noopener noreferrer"
                className="font-fredoka text-sm font-semibold text-[#76c043] hover:text-[#8fd35f] transition-colors"
              >
                Athlogix
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
