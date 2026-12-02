"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { SAMATHI_CONFIG } from "@/config/samathi";

export function ContactInquiryForm() {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanName = name.trim();
    const digits = mobile.replace(/\D/g, "");

    if (cleanName.length < 2) {
      setError("Please enter your name.");
      return;
    }
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setError(null);
    showToast(
      `Thank you, ${cleanName}. For immediate assistance, call ${SAMATHI_CONFIG.phones[0]} or email ${SAMATHI_CONFIG.email}.`,
      "success"
    );
    setName("");
    setMobile("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[20px] border border-[#e1e4ed] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-4"
      noValidate
    >
      <div className="space-y-1">
        <label htmlFor="contact-name" className="block text-xs font-semibold text-[#1a1b21]">
          Name
        </label>
        <input
          id="contact-name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Anand Krishnan"
          className="w-full h-11 rounded-xl border border-[#e1e4ed] bg-[#f8fafc] px-3.5 text-sm text-[#1a1b21] placeholder:text-slate-400 focus:border-[#1a3b8b] focus:bg-white focus:outline-none"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="contact-mobile" className="block text-xs font-semibold text-[#1a1b21]">
          Mobile
        </label>
        <div className="flex h-11 rounded-xl border border-[#e1e4ed] bg-[#f8fafc] overflow-hidden focus-within:border-[#1a3b8b] focus-within:bg-white">
          <span className="inline-flex items-center px-3 text-xs font-medium text-[#444651] border-r border-[#e1e4ed] bg-slate-100/70">
            +91
          </span>
          <input
            id="contact-mobile"
            type="tel"
            inputMode="numeric"
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              if (error) setError(null);
            }}
            placeholder="98765 43210"
            className="flex-1 bg-transparent px-3.5 text-sm text-[#1a1b21] placeholder:text-slate-400 focus:outline-none tabular-nums"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1a3b8b] px-5 text-xs font-semibold tracking-wider uppercase text-white hover:bg-[#112966] transition-colors cursor-pointer"
      >
        <span>GET STARTED</span>
        <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
      </button>
    </form>
  );
}
