"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import type { ShopWithStatus } from "@/types/database";
import { generateShopLetterpadPdf } from "@/lib/pdf/letterpad";
import { ConfirmDialog } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface DownloadLetterpadButtonProps {
  shop: ShopWithStatus;
  compact?: boolean;
}

export function DownloadLetterpadButton({ shop, compact = false }: DownloadLetterpadButtonProps) {
  const { showToast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [confirmExpiredOpen, setConfirmExpiredOpen] = useState(false);

  const isRevoked = shop.status === "revoked" || shop.computed_status === "revoked";
  const isExpired = shop.computed_status === "expired";

  async function executeDownload() {
    setGenerating(true);
    try {
      const pdfBytes = await generateShopLetterpadPdf(shop);
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);

      const safeShopSlug = shop.shop_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${shop.uid}-${safeShopSlug || "letterpad"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(
        isExpired
          ? `Downloaded letterpad for ${shop.uid} (Note: certificate is expired).`
          : `Downloaded letterpad PDF for ${shop.uid}.`,
        isExpired ? "warning" : "success"
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to generate PDF letterpad.",
        "error"
      );
    } finally {
      setGenerating(false);
      setConfirmExpiredOpen(false);
    }
  }

  function handleClick() {
    if (isRevoked) {
      showToast("Letterpad download is blocked for revoked certificates.", "error");
      return;
    }
    if (isExpired) {
      setConfirmExpiredOpen(true);
      return;
    }
    void executeDownload();
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={isRevoked || generating}
        title={
          isRevoked
            ? "Blocked: certificate is revoked"
            : isExpired
              ? "Certificate is expired (download with warning)"
              : "Download A4 PDF Letterpad"
        }
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition min-h-[40px] ${
          isRevoked
            ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
            : isExpired
              ? "border-amber-600 bg-amber-500 text-slate-950 hover:bg-amber-600 cursor-pointer"
              : "border-teal-700 bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
        }`}
      >
        {generating ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          <FileDown className="h-4 w-4 shrink-0" />
        )}
        <span>
          {generating ? "Generating..." : compact ? "PDF" : "Download Letterpad"}
        </span>
      </button>

      <ConfirmDialog
        open={confirmExpiredOpen}
        title={`Certificate ${shop.uid} is Expired`}
        description={`"${shop.shop_name}" expired on ${shop.valid_until}. Scanning the QR code will show EXPIRED until renewed. Do you still want to download a PDF copy with an expiry notice?`}
        confirmLabel="Download Anyway"
        variant="primary"
        loading={generating}
        onCancel={() => setConfirmExpiredOpen(false)}
        onConfirm={executeDownload}
      />
    </>
  );
}
