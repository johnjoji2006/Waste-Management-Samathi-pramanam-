"use client";

import { useEffect, useState } from "react";
import { CalendarCheck2, FileSpreadsheet, X } from "lucide-react";
import { getTodayInIst } from "@/lib/domain/status";

interface MonthlyBackupBannerProps {
  onOpenExport: () => void;
}

export function MonthlyBackupBanner({ onOpenExport }: MonthlyBackupBannerProps) {
  const [visible, setVisible] = useState(false);
  const todayIst = getTodayInIst();
  const isFirstOfMonth = todayIst.endsWith("-01");
  const monthKey = `pramanam_backup_dismissed_${todayIst.slice(0, 7)}`;

  useEffect(() => {
    if (!isFirstOfMonth) return;
    try {
      const dismissed = window.localStorage.getItem(monthKey);
      if (!dismissed) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, [isFirstOfMonth, monthKey]);

  function handleDismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(monthKey, "1");
    } catch {
      // Ignore storage failures
    }
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Monthly offline backup reminder"
      className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <CalendarCheck2 className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-bold">Monthly Offline Backup Reminder (1st of the Month)</p>
          <p className="text-amber-900 mt-0.5">
            Download an offline CSV snapshot of the entire shop registry for Samathi archival
            safety.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-900 cursor-pointer min-h-[38px]"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Export Backup CSV
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss reminder for this month"
          className="rounded-lg p-1.5 text-amber-800 hover:bg-amber-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
