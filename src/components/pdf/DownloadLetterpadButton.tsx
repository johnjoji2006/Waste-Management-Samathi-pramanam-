"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Eye, FileDown, Loader2 } from "lucide-react";
import type { ShopLetterpadData } from "@/types/database";
import { ConfirmDialog } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

const PdfPreviewModal = dynamic(
  () => import("@/components/pdf/PdfPreviewModal").then((mod) => mod.PdfPreviewModal),
  { ssr: false }
);

interface DownloadLetterpadButtonProps {
  shop: ShopLetterpadData;
  compact?: boolean;
  showPreview?: boolean;
}

function triggerBlobDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function DownloadLetterpadButton({
  shop,
  compact = false,
  showPreview = true,
}: DownloadLetterpadButtonProps) {
  const { showToast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [confirmExpiredOpen, setConfirmExpiredOpen] = useState(false);

  const isRevoked = shop.status === "revoked" || shop.computed_status === "revoked";
  const isExpired = shop.computed_status === "expired";

  const safeShopSlug = shop.shop_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  const pdfFileName = `${shop.uid}-${safeShopSlug || "letterpad"}.pdf`;

  const closePreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function buildPdfBlobUrl(): Promise<string> {
    const { fetchLetterpadSettings, generateShopLetterpadPdf } = await import(
      "@/lib/pdf/letterpad"
    );
    const settings = await fetchLetterpadSettings();
    const pdfBytes = await generateShopLetterpadPdf(shop, settings);
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
    return URL.createObjectURL(blob);
  }

  async function executeDownload() {
    setGenerating(true);
    try {
      const url = await buildPdfBlobUrl();
      triggerBlobDownload(url, pdfFileName);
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

  async function handlePreviewClick() {
    if (isRevoked) {
      showToast("Letterpad preview is blocked for revoked certificates.", "error");
      return;
    }
    setPreviewLoading(true);
    try {
      const url = await buildPdfBlobUrl();
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to preview PDF letterpad.", "error");
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleDownloadClick() {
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

  function handleDownloadFromPreview() {
    if (!previewUrl) return;
    triggerBlobDownload(previewUrl, pdfFileName);
    showToast(
      isExpired
        ? `Downloaded letterpad for ${shop.uid} (certificate is expired).`
        : `Downloaded letterpad PDF for ${shop.uid}.`,
      isExpired ? "warning" : "success"
    );
  }

  return (
    <>
      {showPreview && (
        <button
          type="button"
          onClick={handlePreviewClick}
          disabled={isRevoked || previewLoading || generating}
          title={
            isRevoked
              ? "Blocked: certificate is revoked"
              : "Preview A4 PDF letterpad without downloading"
          }
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors duration-150 ${
            compact ? "h-9" : "h-10"
          } ${
            isRevoked
              ? "border-[#171c1a]/10 bg-[#f8fafc] text-[#69726d] cursor-not-allowed"
              : "border-[#171c1a]/15 bg-white text-[#171c1a] hover:bg-[#f1f5f9] cursor-pointer"
          }`}
        >
          {previewLoading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0 text-[#1a3b8b]" strokeWidth={1.5} />
          ) : (
            <Eye className="h-4 w-4 shrink-0 text-[#4a524e]" strokeWidth={1.5} />
          )}
          <span>{previewLoading ? "Loading" : compact ? "Preview" : "Preview PDF"}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleDownloadClick}
        disabled={isRevoked || generating || previewLoading}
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

      {previewUrl && (
        <PdfPreviewModal
          open={Boolean(previewUrl)}
          pdfUrl={previewUrl}
          uid={shop.uid}
          shopName={shop.shop_name}
          isExpired={isExpired}
          onClose={closePreview}
          onDownload={handleDownloadFromPreview}
        />
      )}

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
