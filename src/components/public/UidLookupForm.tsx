"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight } from "lucide-react";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";
import { QrScannerButton } from "@/components/public/QrScannerButton";

interface UidLookupFormProps {
  label: string;
  placeholder: string;
  helpText: string;
  buttonLabel: string;
  invalidFormatError: string;
  initialValue?: string;
  showScanner?: boolean;
}

export function UidLookupForm({
  label,
  placeholder,
  helpText,
  buttonLabel,
  invalidFormatError,
  initialValue = "",
  showScanner = true,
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
    <form onSubmit={handleSubmit} className="w-full space-y-3" noValidate>
      <label htmlFor="uid-lookup-input" className="block text-sm font-medium text-[#171c1a]">
        {label}
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            strokeWidth={1.5}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69726d]"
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
            className="w-full h-11 rounded-lg border border-[#171c1a]/15 bg-white pl-9 pr-3 font-mono text-sm font-medium tracking-wider text-[#171c1a] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#69726d] focus:border-[#0f5e4d] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f5e4d] px-4 text-sm font-medium text-white hover:bg-[#0b4a3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f5e4d] transition-colors duration-150 cursor-pointer shrink-0"
        >
          <span>{buttonLabel}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </button>
        {showScanner && (
          <QrScannerButton label="Scan QR" variant="secondary" className="shrink-0" />
        )}
      </div>

      <p id="uid-lookup-help" className="text-xs text-[#69726d]">
        {helpText}
      </p>

      {error && (
        <p role="alert" className="text-sm text-[#b91c1c]">
          {error}
        </p>
      )}
    </form>
  );
}
