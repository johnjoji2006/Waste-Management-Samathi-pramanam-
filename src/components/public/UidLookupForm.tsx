"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight } from "lucide-react";
import { normalizeUid, isValidUidFormat } from "@/lib/domain/uid";

interface UidLookupFormProps {
  label: string;
  placeholder: string;
  helpText: string;
  buttonLabel: string;
  invalidFormatError: string;
  initialValue?: string;
}

export function UidLookupForm({
  label,
  placeholder,
  helpText,
  buttonLabel,
  invalidFormatError,
  initialValue = "",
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
      // Allow redirect if user entered something prefixed with HWMS- of right length,
      // otherwise show crisp format guidance before navigating.
      if (!cleaned.startsWith("HWMS-") || cleaned.length !== 13) {
        setError(invalidFormatError);
        return;
      }
    }

    setError(null);
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-2.5" noValidate>
      <label htmlFor="uid-lookup-input" className="block text-sm font-semibold text-slate-800">
        {label}
      </label>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400"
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
            className="w-full min-h-[50px] rounded-xl border-2 border-slate-300 bg-white pl-11 pr-4 py-3 font-mono text-base font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition cursor-pointer"
        >
          <span>{buttonLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <p id="uid-lookup-help" className="text-xs text-slate-600">
        {helpText}
      </p>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
