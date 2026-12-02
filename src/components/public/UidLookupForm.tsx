"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck, CheckCircle2, QrCode } from "lucide-react";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { QrScannerButton } from "@/components/public/QrScannerButton";

interface UidLookupFormProps {
  label?: string;
  placeholder?: string;
  helpText?: string;
  buttonLabel?: string;
  invalidFormatError?: string;
  initialValue?: string;
  showScanner?: boolean;
  showFieldVerificationInfo?: boolean;
}

export function UidLookupForm({
  label = "Certificate or Letterpad Reference ID",
  placeholder = "Enter Reference ID (e.g., HWMS-8K9P2X4M)",
  helpText = "Inspectors: enter the code printed beneath the document QR code.",
  buttonLabel = "Verify Now",
  invalidFormatError = "Please enter a valid Reference ID in the format HWMS-XXXXXXXX.",
  initialValue = "",
  showScanner = true,
  showFieldVerificationInfo = false,
}: UidLookupFormProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = normalizeUid(value);
    if (!cleaned) {
      setError(invalidFormatError);
      return;
    }

    if (!isValidUidFormat(cleaned)) {
      if (!cleaned.startsWith("HWMS-") || cleaned.length !== 13) {
        setError(invalidFormatError);
        return;
      }
    }

    setError(null);
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="w-full space-y-6">
      <form onSubmit={handleSubmit} className="w-full space-y-3" noValidate>
        <label htmlFor="uid-lookup-input" className="block text-sm font-semibold text-[#1a1b21]">
          {label}
        </label>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              strokeWidth={1.75}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            />
            <input
              id="uid-lookup-input"
              name="uid"
              type="text"
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              value={value}
              onChange={(e) => {
                setValue(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              placeholder={placeholder}
              aria-describedby="uid-lookup-help"
              className="w-full h-12 rounded-xl border border-[#e1e4ed] bg-[#f8fafc] pl-11 pr-4 font-mono text-sm font-medium tracking-wider text-[#1a1b21] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#1a3b8b] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="h-12 sm:min-w-[170px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1a3b8b] px-6 text-sm font-semibold text-white hover:bg-[#112966] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a3b8b] transition-colors duration-150 cursor-pointer shrink-0"
          >
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>{buttonLabel}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-0.5">
          <p id="uid-lookup-help" className="text-xs text-[#444651]">
            {helpText}
          </p>
          {showScanner && (
            <QrScannerButton label="Scan QR Code" variant="green" className="sm:shrink-0" />
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </form>

      {showFieldVerificationInfo && (
        <div className="border-t border-[#e1e4ed] pt-6 flex flex-col sm:flex-row items-center justify-center gap-6">
          <div className="relative h-24 w-24 rounded-2xl border border-[#e1e4ed] bg-[#f1f5f9] flex items-center justify-center shrink-0">
            <QrCode className="h-12 w-12 text-[#1a3b8b]" strokeWidth={1.5} />
            <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#76c043] text-white border-2 border-white">
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
            </span>
          </div>
          <div className="text-center sm:text-left max-w-md space-y-1">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1a3b8b]">
              <CheckCircle2 className="h-4 w-4 text-[#76c043]" strokeWidth={2} />
              <span>Instant Field Verification</span>
            </div>
            <p className="text-xs sm:text-sm text-[#444651] leading-relaxed">
              Scan the QR code on your physical letterhead/certificate, or type the Reference ID
              above to instantly verify active waste collection licenses, expiry, and shop details.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
