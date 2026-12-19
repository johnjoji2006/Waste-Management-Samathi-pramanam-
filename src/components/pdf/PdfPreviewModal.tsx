"use client";

import { useEffect } from "react";
import { Download, ExternalLink, X } from "lucide-react";

interface PdfPreviewModalProps {
  open: boolean;
  pdfUrl: string | null;
  uid: string;
  shopName: string;
  isExpired?: boolean;
  onClose: () => void;
  onDownload: () => void;
}

export function PdfPreviewModal({
  open,
  pdfUrl,
  uid,
  shopName,
  isExpired = false,
  onClose,
  onDownload,
}: PdfPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !pdfUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#171c1a]/15 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171c1a]/10 bg-[#f8fafc] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                id="pdf-preview-title"
                className="font-mono text-sm font-semibold text-[#1a3b8b] tabular-nums"
              >
                {uid}
              </span>
              {isExpired && (
                <span className="rounded-md border border-[#d97706]/30 bg-[#fffbeb] px-2 py-0.5 text-xs font-medium text-[#92400e]">
                  Expired
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[#4a524e]">{shopName}</p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs font-medium text-[#171c1a] hover:bg-[#f1f5f9] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#4a524e]" strokeWidth={1.5} />
              <span className="hidden sm:inline">Open in tab</span>
            </a>

            <button
              type="button"
              onClick={onDownload}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1a3b8b] px-3 text-xs font-medium text-white hover:bg-[#112966] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#171c1a]/15 bg-white text-[#4a524e] hover:bg-[#f1f5f9] hover:text-[#171c1a] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Inline PDF Frame */}
        <div className="relative flex-1 bg-slate-200">
          <iframe
            src={pdfUrl}
            title={`Letterpad PDF preview for ${uid}`}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
