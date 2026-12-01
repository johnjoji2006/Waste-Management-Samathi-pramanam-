"use client";

import { useState, useSyncExternalStore } from "react";
import { CalendarCheck2, FileSpreadsheet, X } from "lucide-react";
import { getTodayInIst } from "@/lib/domain/status";

interface MonthlyBackupBannerProps {
  onOpenExport: () => void;
}

const emptySubscribe = () => () => {};

export function MonthlyBackupBanner({ onOpenExport }: MonthlyBackupBannerProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIst = getTodayInIst();
  const isFirstOfMonth = todayIst.endsWith("-01");
  const monthKey = `pramanam_backup_dismissed_${todayIst.slice(0, 7)}`;

  const [dismissedInSession, setDismissedInSession] = useState(false);

  if (!isClient || !isFirstOfMonth || dismissedInSession) {
    return null;
  }

  let dismissedInStorage = false;
  try {
    dismissedInStorage = Boolean(window.localStorage.getItem(monthKey));
  } catch {
    dismissedInStorage = false;
  }

  if (dismissedInStorage) {
    return null;
  }

  function handleDismiss() {
    setDismissedInSession(true);
    try {
      window.localStorage.setItem(monthKey, "1");
    } catch {
      // Ignore storage failures
    }
  }

  return (
    <div
      role="region"
      aria-label="Monthly offline backup reminder"
      className="rounded-xl border border-[#d97706]/30 bg-[#fffbeb] p-4 text-[#78350f] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-start gap-2.5">
        <CalendarCheck2 className="h-4 w-4 text-[#b45309] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="text-sm">
          <p className="font-medium text-[#171c1a]">Monthly offline backup reminder</p>
          <p className="text-[#4a524e] mt-0.5">
            Download an offline CSV snapshot of the shop registry on the 1st of each month.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#171c1a] px-3.5 text-xs font-medium text-white hover:bg-[#2c3431] transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} />
          Export backup CSV
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss reminder for this month"
          className="rounded-lg p-1.5 text-[#69726d] hover:bg-[#efece6] hover:text-[#171c1a] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
