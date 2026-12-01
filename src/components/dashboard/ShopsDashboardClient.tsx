"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  PlusCircle,
  FilterX,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ShieldBan,
  RotateCcw,
  Store,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDateIndian } from "@/lib/domain/status";
import type { ComputedShopStatus, ShopWithStatus, StaffRole } from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { DownloadLetterpadButton } from "@/components/pdf/DownloadLetterpadButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { ExportCsvModal } from "./ExportCsvModal";
import { MonthlyBackupBanner } from "./MonthlyBackupBanner";
import { useToast } from "@/components/ui/ToastProvider";

const PAGE_SIZE = 20;

interface ShopsDashboardClientProps {
  staffRole: StaffRole;
  initialWards: string[];
}

export function ShopsDashboardClient({ staffRole, initialWards }: ShopsDashboardClientProps) {
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ComputedShopStatus>("");
  const [wardFilter, setWardFilter] = useState("");
  const [issueFrom, setIssueFrom] = useState("");
  const [issueTo, setIssueTo] = useState("");
  const [page, setPage] = useState(1);

  const [shops, setShops] = useState<ShopWithStatus[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [wards, setWards] = useState<string[]>(initialWards);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<ShopWithStatus | null>(null);
  const [reinstateTarget, setReinstateTarget] = useState<ShopWithStatus | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchShops = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const supabase = createClient();
      let query = supabase
        .from("shops_with_status")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      if (debouncedSearch.trim()) {
        const safeQ = debouncedSearch.trim().replace(/[,()%*]/g, " ");
        query = query.or(
          `shop_name.ilike.%${safeQ}%,owner_name.ilike.%${safeQ}%,uid.ilike.%${safeQ}%`
        );
      }

      if (statusFilter) {
        query = query.eq("computed_status", statusFilter);
      }

      if (wardFilter) {
        query = query.eq("ward", wardFilter);
      }

      if (issueFrom) {
        query = query.gte("issue_date", issueFrom);
      }

      if (issueTo) {
        query = query.lte("issue_date", issueTo);
      }

      const fromIdx = (page - 1) * PAGE_SIZE;
      const toIdx = fromIdx + PAGE_SIZE - 1;
      query = query.range(fromIdx, toIdx);

      const { data, count, error } = await query;
      if (error) {
        setFetchError(error.message);
        setShops([]);
        setTotalCount(0);
        return;
      }

      const rows = (data ?? []) as ShopWithStatus[];
      setShops(rows);
      setTotalCount(count ?? 0);

      // Keep ward options fresh if a new ward appears
      const wardSet = new Set(wards);
      let added = false;
      for (const r of rows) {
        if (r.ward && !wardSet.has(r.ward)) {
          wardSet.add(r.ward);
          added = true;
        }
      }
      if (added) {
        setWards(Array.from(wardSet).sort((a, b) => a.localeCompare(b)));
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load shops.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, wardFilter, issueFrom, issueTo, page, wards]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchShops();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchShops]);

  function resetFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("");
    setWardFilter("");
    setIssueFrom("");
    setIssueTo("");
    setPage(1);
  }

  async function handleConfirmRevoke(reason?: string) {
    if (!revokeTarget || !reason) return;
    setActionLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("revoke_shop", {
        p_shop_id: revokeTarget.id,
        p_reason: reason,
      });
      if (error) {
        showToast(error.message || "Failed to revoke shop.", "error");
        return;
      }
      showToast(`Revoked ${revokeTarget.uid}`, "warning");
      setRevokeTarget(null);
      await fetchShops();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmReinstate() {
    if (!reinstateTarget) return;
    setActionLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reinstate_shop", {
        p_shop_id: reinstateTarget.id,
        p_reason: "Reinstated from dashboard",
      });
      if (error) {
        showToast(error.message || "Failed to reinstate shop.", "error");
        return;
      }
      showToast(`Reinstated ${reinstateTarget.uid}`, "success");
      setReinstateTarget(null);
      await fetchShops();
    } finally {
      setActionLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasFilters = Boolean(search || statusFilter || wardFilter || issueFrom || issueTo);
  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(totalCount, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <MonthlyBackupBanner onOpenExport={() => setExportOpen(true)} />

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Registered Shops</h1>
          <p className="text-sm text-slate-600">
            Manage shop clearances, print QR letterpads, and monitor certificate validity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer min-h-[44px]"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            <span>Export CSV</span>
          </button>

          <Link
            href="/dashboard/shops/new"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 min-h-[44px]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Register New Shop</span>
          </Link>
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <label
              htmlFor="shop-search"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Search (Shop, Owner, or Reference ID)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="shop-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, owner, or HWMS-..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none min-h-[42px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="status-filter"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Status
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | ComputedShopStatus);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none min-h-[42px]"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ward-filter"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Ward / Panchayat
            </label>
            <select
              id="ward-filter"
              value={wardFilter}
              onChange={(e) => {
                setWardFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none min-h-[42px]"
            >
              <option value="">All Wards</option>
              {wards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="issue-from"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Issued From
              </label>
              <input
                id="issue-from"
                type="date"
                value={issueFrom}
                onChange={(e) => {
                  setIssueFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none min-h-[42px]"
              />
            </div>
            <div>
              <label htmlFor="issue-to" className="block text-xs font-semibold text-slate-600 mb-1">
                Issued To
              </label>
              <input
                id="issue-to"
                type="date"
                value={issueTo}
                onChange={(e) => {
                  setIssueTo(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none min-h-[42px]"
              />
            </div>
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" />
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Error State */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-4 flex items-center justify-between gap-4 text-sm text-red-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-red-700 shrink-0" />
            <span>Failed to load shops: {fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchShops()}
            className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table / Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : shops.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Store className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">No matching shops found</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {hasFilters
                ? "Try adjusting your search query or filters to see more certificates."
                : "Register your first shop to generate an official Pramanam Reference ID and QR letterpad."}
            </p>
            {!hasFilters && (
              <Link
                href="/dashboard/shops/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <PlusCircle className="h-4 w-4" />
                Register Shop
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Reference ID</th>
                  <th className="px-4 py-3">Shop & Owner</th>
                  <th className="px-4 py-3">Ward</th>
                  <th className="px-4 py-3">Validity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Scans</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/dashboard/shops/${shop.id}`}
                        className="font-mono font-bold text-teal-800 hover:underline"
                      >
                        {shop.uid}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 min-w-[200px]">
                      <p className="font-semibold text-slate-900">{shop.shop_name}</p>
                      <p className="text-xs text-slate-600">{shop.owner_name}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{shop.ward}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-700">
                      <p>Issued: {formatDateIndian(shop.issue_date)}</p>
                      <p className="font-semibold text-slate-900">
                        Until: {formatDateIndian(shop.valid_until)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        status={shop.computed_status}
                        label={shop.computed_status.toUpperCase()}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                      {shop.scan_count}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <DownloadLetterpadButton shop={shop} compact />
                        <Link
                          href={`/dashboard/shops/${shop.id}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 min-h-[40px]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                        {staffRole === "super_admin" && shop.status === "active" && (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(shop)}
                            title="Revoke certificate"
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer min-h-[40px]"
                          >
                            <ShieldBan className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {staffRole === "super_admin" && shop.status === "revoked" && (
                          <button
                            type="button"
                            onClick={() => setReinstateTarget(shop)}
                            title="Reinstate certificate"
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer min-h-[40px]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <p>
            Showing <strong>{startItem}</strong>–<strong>{endItem}</strong> of{" "}
            <strong>{totalCount}</strong> shop{totalCount === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer min-h-[36px]"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <span className="font-medium text-slate-800">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer min-h-[36px]"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Revoke ${revokeTarget?.uid ?? ""}?`}
        description={`Revoking "${revokeTarget?.shop_name ?? ""}" immediately marks it REVOKED on public scans and blocks letterpad downloads.`}
        confirmLabel="Confirm Revocation"
        variant="danger"
        requireReason
        reasonLabel="Revocation Reason"
        reasonPlaceholder="e.g. Waste disposal violation / closed permanently"
        loading={actionLoading}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />

      <ConfirmDialog
        open={Boolean(reinstateTarget)}
        title={`Reinstate ${reinstateTarget?.uid ?? ""}?`}
        description={`Reinstating "${reinstateTarget?.shop_name ?? ""}" restores its clearance status based on valid-until date.`}
        confirmLabel="Confirm Reinstate"
        variant="primary"
        loading={actionLoading}
        onCancel={() => setReinstateTarget(null)}
        onConfirm={handleConfirmReinstate}
      />

      <ExportCsvModal open={exportOpen} wards={wards} onClose={() => setExportOpen(false)} />
    </div>
  );
}
