"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, Search } from "lucide-react";
import { KERALA_DISTRICTS } from "@/lib/domain/kerala-districts";

interface DistrictSelectProps {
  value: string;
  onChange: (district: string) => void;
  id?: string;
  placeholder?: string;
  buttonClassName?: string;
}

export function DistrictSelect({
  value,
  onChange,
  id,
  placeholder = "Select district...",
  buttonClassName,
}: DistrictSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [...KERALA_DISTRICTS];
    return KERALA_DISTRICTS.filter((d) => d.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={
          buttonClassName ??
          "w-full h-10 inline-flex items-center justify-between gap-2 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm text-[#171c1a] hover:border-[#1a3b8b]/50 focus:border-[#1a3b8b] focus:outline-none cursor-pointer"
        }
      >
        <span className="inline-flex items-center gap-2 truncate">
          <MapPin className="h-3.5 w-3.5 text-[#1a3b8b] shrink-0" />
          <span className={value ? "font-medium" : "text-[#69726d]"}>{value || placeholder}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#69726d] shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-[#171c1a]/15 bg-white shadow-lg overflow-hidden"
        >
          <div className="p-2 border-b border-[#171c1a]/10 bg-[#f8fafc]">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#69726d] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Kerala district..."
                className="w-full h-8 rounded-md border border-[#171c1a]/15 bg-white pl-8 pr-2.5 text-xs text-[#171c1a] focus:border-[#1a3b8b] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#69726d]">
                No district matches &ldquo;{query}&rdquo;
              </p>
            ) : (
              filtered.map((district) => {
                const isSelected = district.toLowerCase() === value.trim().toLowerCase();
                return (
                  <button
                    key={district}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(district);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#eef2ff] text-[#1a3b8b]"
                        : "text-[#171c1a] hover:bg-[#f1f5f9]"
                    }`}
                  >
                    <span>{district}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-[#1a3b8b]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
