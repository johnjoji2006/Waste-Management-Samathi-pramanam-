"use client";

import { useState } from "react";
import { Download, Loader2, X, FileSpreadsheet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SHOP_EXPORT_COLUMNS } from "@/lib/supabase/queries";
import { buildShopsCsv } from "@/lib/csv/export";
import { downloadShopsExcel } from "@/lib/excel/export";
import { KERALA_DISTRICTS } from "@/lib/domain/kerala-districts";
import { getIndianFYQuarterOptions } from "@/lib/domain/fiscal-year";
import { getTodayInIst } from "@/lib/domain/status";
import { getPublicSiteUrl } from "@/config/samithi";
import type { ComputedShopStatus, ShopWithStatus } from "@/types/database";
import { useToast } from "@/components/ui/ToastProvider";

type DateScope = "all" | "quarter" | "range" | "month";
type ExportFormat = "xlsx" | "csv";

interface ExportCsvModalProps {
  open: boolean;
  wards: string[];
  onClose: () => void;
}

export function ExportCsvModal({ open, wards, onClose }: ExportCsvModalProps) {
  const { showToast } = useToast();
  const quarterOptions = getIndianFYQuarterOptions();
  const todayIst = getTodayInIst();

  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");
  const [dateScope, setDateScope] = useState<DateScope>("all");
  const [selectedQuarterIdx, setSelectedQuarterIdx] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState(todayIst.slice(0, 7));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ComputedShopStatus>("");
  const [wardFilter, setWardFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [exporting, setExporting] = useState(false);

  if (!open) return null;

  function resolveDateBounds(): { start?: string; end?: string } {
    if (dateScope === "quarter") {
      const q = quarterOptions[selectedQuarterIdx];
      return q ? { start: q.startDate, end: q.endDate } : {};
    }
    if (dateScope === "month" && /^\d{4}-\d{2}$/.test(selectedMonth)) {
      const [y, m] = selectedMonth.split("-").map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return {
        start: `${selectedMonth}-01`,
        end: `${selectedMonth}-${String(lastDay).padStart(2, "0")}`,
      };
    }
    if (dateScope === "range") {
      return {
        start: fromDate || undefined,
        end: toDate || undefined,
      };
    }
    return {};
  }

  async function handleExport() {
    setExporting(true);
    try {
      const supabase = createClient();
      const { start, end } = resolveDateBounds();

      const allRows: ShopWithStatus[] = [];
      const batchSize = 1000;
      let offset = 0;

      while (true) {
        let query = supabase
          .from("shops_with_status")
          .select(SHOP_EXPORT_COLUMNS)
          .order("issue_date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(offset, offset + batchSize - 1);

        if (statusFilter) {
          query = query.eq("computed_status", statusFilter);
        }
        if (wardFilter) {
          query = query.eq("ward", wardFilter);
        }
        if (districtFilter) {
          query = query.eq("district", districtFilter);
        }
        if (start) {
          query = query.gte("issue_date", start);
        }
        if (end) {
          query = query.lte("issue_date", end);
        }

        const { data, error } = await query;
        if (error) {
          showToast(error.message || "Failed to fetch rows for CSV export.", "error");
          return;
        }

        const batch = (data ?? []) as ShopWithStatus[];
        allRows.push(...batch);
        if (batch.length < batchSize) break;
        offset += batchSize;
      }

      const filtersMeta = {
        format: exportFormat,
        date_scope: dateScope,
        issue_from: start ?? null,
        issue_to: end ?? null,
        status: statusFilter || "all",
        ward: wardFilter || "all",
        district: districtFilter || "all",
      };

      // Audit log BEFORE downloading
      const { error: logError } = await supabase.rpc("log_csv_export", {
        p_filters: filtersMeta,
        p_row_count: allRows.length,
      });

      if (logError) {
        showToast(logError.message || "Could not record export audit log.", "error");
        return;
      }

      if (exportFormat === "xlsx") {
        await downloadShopsExcel(allRows, getPublicSiteUrl(), `hwms-registry-${todayIst}.xlsx`);
        showToast(`Exported ${allRows.length} shop record(s) to Excel (.xlsx).`, "success");
      } else {
        const csvContent = buildShopsCsv(allRows, getPublicSiteUrl());
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `hwms-registry-${todayIst}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Exported ${allRows.length} shop record(s) to CSV.`, "success");
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed.", "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-csv-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="export-csv-title" className="text-lg font-bold text-slate-900">
                Export Registry to Excel
              </h2>
              <p className="text-xs text-slate-500">
                Includes Ref ID, shop &amp; owner details, district, validity dates, status, scans,
                and verification URL.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            aria-label="Close export modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="block font-semibold text-slate-800 mb-1.5">File Format</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportFormat("xlsx")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                  exportFormat === "xlsx"
                    ? "border-[#1a3b8b] bg-[#eef2ff] text-[#1a3b8b]"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Excel Workbook (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => setExportFormat("csv")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                  exportFormat === "csv"
                    ? "border-[#1a3b8b] bg-[#eef2ff] text-[#1a3b8b]"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                CSV (.csv)
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-800 mb-1.5">Issue Date Scope</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ["all", "Entire Registry"],
                  ["quarter", "Indian FY Qtr"],
                  ["month", "Month"],
                  ["range", "Date Range"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDateScope(value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                    dateScope === value
                      ? "border-teal-700 bg-teal-50 text-teal-900"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {dateScope === "quarter" && (
            <div>
              <label htmlFor="csv-fy-quarter" className="block font-semibold text-slate-800 mb-1">
                Financial Quarter (Apr–Mar Indian FY)
              </label>
              <select
                id="csv-fy-quarter"
                value={selectedQuarterIdx}
                onChange={(e) => setSelectedQuarterIdx(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                {quarterOptions.map((opt, idx) => (
                  <option key={opt.label} value={idx}>
                    {opt.label} ({opt.startDate} to {opt.endDate})
                  </option>
                ))}
              </select>
            </div>
          )}

          {dateScope === "month" && (
            <div>
              <label htmlFor="csv-month" className="block font-semibold text-slate-800 mb-1">
                Issue Month
              </label>
              <input
                id="csv-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}

          {dateScope === "range" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="csv-from" className="block font-semibold text-slate-800 mb-1">
                  Issue Date From
                </label>
                <input
                  id="csv-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="csv-to" className="block font-semibold text-slate-800 mb-1">
                  Issue Date To
                </label>
                <input
                  id="csv-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="csv-status" className="block font-semibold text-slate-800 mb-1">
                Status
              </label>
              <select
                id="csv-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "" | ComputedShopStatus)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>

            <div>
              <label htmlFor="csv-district" className="block font-semibold text-slate-800 mb-1">
                District
              </label>
              <select
                id="csv-district"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none"
              >
                <option value="">All Districts</option>
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="csv-ward" className="block font-semibold text-slate-800 mb-1">
                Ward / Panchayat
              </label>
              <select
                id="csv-ward"
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#1a3b8b] focus:outline-none"
              >
                <option value="">All Wards</option>
                {wards.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[42px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1a3b8b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112966] disabled:opacity-60 cursor-pointer min-h-[42px]"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {exporting
                ? "Exporting..."
                : exportFormat === "xlsx"
                  ? "Download Excel (.xlsx)"
                  : "Download CSV"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
