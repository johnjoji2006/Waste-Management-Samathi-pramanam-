"use client";

import { FileDown } from "lucide-react";
import type { ShopWithStatus } from "@/types/database";
import { useToast } from "@/components/ui/ToastProvider";

interface DownloadLetterpadButtonProps {
  shop: ShopWithStatus;
  compact?: boolean;
}

export function DownloadLetterpadButton({ shop, compact = false }: DownloadLetterpadButtonProps) {
  const { showToast } = useToast();

  function handleClick() {
    if (shop.computed_status === "revoked") {
      showToast("Letterpad download is blocked for revoked certificates.", "error");
      return;
    }
    showToast(`Letterpad PDF generator ready in Phase 4 for ${shop.uid}`, "warning");
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={shop.computed_status === "revoked"}
      title={
        shop.computed_status === "revoked"
          ? "Blocked: certificate is revoked"
          : "Download A4 PDF Letterpad"
      }
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition min-h-[40px] ${
        shop.computed_status === "revoked"
          ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
          : "border-teal-700 bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
      }`}
    >
      <FileDown className="h-4 w-4 shrink-0" />
      <span>{compact ? "PDF" : "Download Letterpad"}</span>
    </button>
  );
}
