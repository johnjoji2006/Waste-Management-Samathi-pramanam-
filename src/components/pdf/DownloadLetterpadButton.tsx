"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import type { ShopWithStatus } from "@/types/database";
import { fetchLetterpadSettings, generateShopLetterpadPdf } from "@/lib/pdf/letterpad";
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
      const settings = await fetchLetterpadSettings();
      const pdfBytes = await generateShopLetterpadPdf(shop, settings);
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
          ? `Downloaded letterpad for ${shop.uid} (certificate is expired).`
          : `Downloaded letterpad PDF for ${shop.uid}.`,
        isExpired ? "warning" : "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate PDF letterpad.", "error");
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
              : "Download A4 PDF letterpad"
        }
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors duration-150 ${
          compact ? "h-9" : "h-10"
        } ${
          isRevoked
            ? "border-[#171c1a]/10 bg-[#f8fafc] text-[#69726d] cursor-not-allowed"
            : isExpired
              ? "border-[#d97706]/40 bg-[#fffbeb] text-[#92400e] hover:bg-[#fef3c7] cursor-pointer"
              : "border-[#1a3b8b] bg-[#1a3b8b] text-white hover:bg-[#112966] cursor-pointer"
        }`}
      >
        {generating ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.5} />
        ) : (
          <FileDown className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        )}
        <span>{generating ? "Generating" : compact ? "PDF" : "Download letterpad"}</span>
      </button>

      <ConfirmDialog
        open={confirmExpiredOpen}
        title={`Certificate ${shop.uid} is expired`}
        description={`"${shop.shop_name}" expired on ${shop.valid_until}. Scanning the QR code will show EXPIRED until renewed. Download a PDF copy with an expiry notice?`}
        confirmLabel="Download anyway"
        variant="primary"
        loading={generating}
        onCancel={() => setConfirmExpiredOpen(false)}
        onConfirm={executeDownload}
      />
    </>
  );
}
