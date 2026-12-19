"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { PublicVerifiedShop } from "@/types/database";

interface DownloadCertificateButtonProps {
  shop: PublicVerifiedShop;
}

export function DownloadCertificateButton({ shop }: DownloadCertificateButtonProps) {
  const { showToast } = useToast();
  const [generating, setGenerating] = useState(false);

  async function handleDownload() {
    setGenerating(true);
    try {
      const { generateVerificationCertificatePdf } = await import(
        "@/lib/pdf/verification-certificate"
      );
      const pdfBytes = await generateVerificationCertificatePdf(shop);
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${shop.uid}-certificate.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to download certificate.", "error");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={generating}
      className="h-10 sm:h-11 w-full rounded-full bg-[#d9f39a] hover:bg-[#cce980] text-[#1a1b21] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
    >
      {generating && <Loader2 className="h-4 w-4 animate-spin" />}
      <span>{generating ? "Downloading..." : "Download"}</span>
    </button>
  );
}
