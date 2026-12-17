"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, QrCode, Home, LockKeyhole } from "lucide-react";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { SamathiMark } from "@/components/public/SamathiMark";

export function VerifyHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-white border-b border-[#e1e4ed]/70 relative z-30 shrink-0">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <SamathiMark className="h-9 w-9 shrink-0" />
          <div className="leading-tight min-w-0">
            <span className="block text-[14px] font-semibold text-[#1a3b8b] truncate">
              {SAMATHI_CONFIG.organizationName}
            </span>
            <span className="block font-mono text-[11px] text-[#444651]">
              Reg. No: {SAMATHI_CONFIG.registrationNo}
            </span>
          </div>
        </Link>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="h-9 w-9 rounded-full border-2 border-[#1a1b21] flex items-center justify-center text-[#1a1b21] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {open ? (
              <X className="h-4 w-4" strokeWidth={2.25} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={2.25} />
            )}
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[#e1e4ed] bg-white p-1.5 shadow-lg z-40">
              <Link
                href="/verify"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1a1b21] hover:bg-slate-100"
              >
                <QrCode className="h-4 w-4 text-[#1a3b8b]" />
                <span>Scan / Verify Another</span>
              </Link>
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1a1b21] hover:bg-slate-100"
              >
                <Home className="h-4 w-4 text-[#1a3b8b]" />
                <span>Home</span>
              </Link>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1a1b21] hover:bg-slate-100"
              >
                <LockKeyhole className="h-4 w-4 text-[#1a3b8b]" />
                <span>Staff Login</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
