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
          <p className="font-medium text-[#78350f]">Monthly offline backup reminder</p>
          <p className="text-xs text-[#92400e] mt-0.5">
            Download an offline Excel snapshot of the shop registry for Samithi records
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="h-9 inline-flex items-center gap-2 rounded-lg bg-[#92400e] px-3 text-xs font-medium text-white hover:bg-[#78350f] transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} />
          Export backup Excel
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss reminder for this month"
          className="rounded-lg p-1.5 text-[#92400e] hover:bg-[#fef3c7] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
