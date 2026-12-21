"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Search,
  PlusCircle,
  FilterX,
  ChevronLeft,
  ChevronRight,
  ShieldBan,
  RotateCcw,
  Store,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SHOP_LIST_COLUMNS } from "@/lib/supabase/queries";
import { getCachedOrFetch, invalidateCache, setCacheValue } from "@/lib/cache/client-cache";
import { formatDateIndian, formatDateTimeIst } from "@/lib/domain/status";
import { buildShopSearchOrFilters } from "@/lib/domain/search";
import type { ComputedShopStatus, ShopListItem, StaffRole } from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { DownloadLetterpadButton } from "@/components/pdf/DownloadLetterpadButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { MonthlyBackupBanner } from "./MonthlyBackupBanner";
import { useToast } from "@/components/ui/ToastProvider";

const ExportCsvModal = dynamic(
  () => import("./ExportCsvModal").then((mod) => mod.ExportCsvModal),
  { ssr: false }
);

const PAGE_SIZE = 20;

interface ShopTableRowProps {
  shop: ShopListItem;
  staffRole: StaffRole;
  onRevoke: (shop: ShopListItem) => void;
  onReinstate: (shop: ShopListItem) => void;
}

const ShopTableRow = memo(function ShopTableRow({
  shop,
  staffRole,
  onRevoke,
  onReinstate,
}: ShopTableRowProps) {
  return (
    <tr className="hover:bg-[#f8fafc]/60 transition-colors">
      <td className="px-4 py-3 whitespace-nowrap">
        <Link
          href={`/dashboard/shops/${shop.id}`}
          className="font-mono font-medium text-[#1a3b8b] hover:underline tabular-nums"
        >
          {shop.uid}
        </Link>
      </td>
      <td className="px-4 py-3 min-w-[200px] max-w-[260px]">
        <p className="font-medium text-[#171c1a] [overflow-wrap:anywhere]">{shop.shop_name}</p>
        <p className="text-xs text-[#69726d] [overflow-wrap:anywhere]">{shop.owner_name}</p>
        {shop.created_by && (
          <p
            className="mt-0.5 text-[11px] text-[#69726d]/85 truncate max-w-[220px]"
            title={`Created by ${shop.created_by}`}
          >
            by {shop.created_by}
          </p>
        )}
      </td>
      <td className="px-4 py-3 text-[#4a524e] whitespace-nowrap">
        {shop.ward}
        {shop.district ? `, ${shop.district}` : ""}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-xs text-[#4a524e] tabular-nums">
        <p>Issued {formatDateIndian(shop.issue_date)}</p>
        <p className="font-medium text-[#171c1a]">Until {formatDateIndian(shop.valid_until)}</p>
        {shop.created_at && (
          <p
            className="mt-0.5 text-[11px] text-[#69726d]"
            title="Actual registration date and time (IST)"
          >
            Reg. {formatDateTimeIst(shop.created_at)}
          </p>
        )}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <StatusBadge status={shop.computed_status} label={shop.computed_status} />
      </td>
      <td className="px-4 py-3 text-right font-mono text-[#4a524e] tabular-nums">
        {shop.scan_count}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <div className="flex items-center justify-end gap-2">
          <DownloadLetterpadButton shop={shop} compact />
          {staffRole === "super_admin" && shop.status === "active" && (
            <button
              type="button"
              onClick={() => onRevoke(shop)}
              title="Revoke certificate"
              className="h-9 inline-flex items-center justify-center rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] px-2.5 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] transition-colors cursor-pointer"
            >
              <ShieldBan className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
          {staffRole === "super_admin" && shop.status === "revoked" && (
            <button
              type="button"
              onClick={() => onReinstate(shop)}
              title="Reinstate certificate"
              className="h-9 inline-flex items-center justify-center rounded-lg border border-[#16a34a]/25 bg-[#16a34a]/10 px-2.5 text-xs font-medium text-[#146c38] hover:bg-[#16a34a]/20 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

interface ShopsDashboardClientProps {
  staffRole: StaffRole;
  currentUserEmail?: string;
  initialWards: string[];
  initialCreators?: string[];
  initialShops?: ShopListItem[];
  initialTotalCount?: number;
}

export function ShopsDashboardClient({
  staffRole,
  currentUserEmail,
  initialWards,
  initialCreators = [],
  initialShops,
  initialTotalCount,
}: ShopsDashboardClientProps) {
  const { showToast } = useToast();
  const hasInitialData = initialShops !== undefined;
  const skipInitialFetchRef = useRef(hasInitialData);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ComputedShopStatus>("");
  const [wardFilter, setWardFilter] = useState("");
  const [createdByFilter, setCreatedByFilter] = useState("");
  const [issueFrom, setIssueFrom] = useState("");
  const [issueTo, setIssueTo] = useState("");
  const [page, setPage] = useState(1);

  const [shops, setShops] = useState<ShopListItem[]>(initialShops ?? []);
  const [totalCount, setTotalCount] = useState(initialTotalCount ?? 0);
  const [wards, setWards] = useState<string[]>(initialWards);
  const [creators, setCreators] = useState<string[]>(initialCreators);
  const [loading, setLoading] = useState(!hasInitialData);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<ShopListItem | null>(null);
  const [reinstateTarget, setReinstateTarget] = useState<ShopListItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    if (hasInitialData && initialShops) {
      setCacheValue(
        "shops:::::::1",
        { rows: initialShops, count: initialTotalCount ?? 0 },
        30_000
      );
    }
  }, [hasInitialData, initialShops, initialTotalCount]);

  const fetchShops = useCallback(async () => {
    const cacheKey = `shops:${debouncedSearch.trim()}:${statusFilter}:${wardFilter}:${createdByFilter}:${issueFrom}:${issueTo}:${page}`;
    setLoading(true);
    setFetchError(null);
    try {
      const result = await getCachedOrFetch(
        cacheKey,
        async () => {
          const supabase = createClient();
          let query = supabase
            .from("shops_with_status")
            .select(SHOP_LIST_COLUMNS, { count: "exact" })
            .order("created_at", { ascending: false });

          const searchOrFilters = buildShopSearchOrFilters(debouncedSearch);
          for (const orFilter of searchOrFilters) {
            query = query.or(orFilter);
          }

          if (statusFilter) {
            query = query.eq("computed_status", statusFilter);
          }

          if (wardFilter) {
            query = query.eq("ward", wardFilter);
          }

          if (createdByFilter) {
            query = query.eq("created_by", createdByFilter);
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
            throw new Error(error.message);
          }

          return {
            rows: (data ?? []) as ShopListItem[],
            count: count ?? 0,
          };
        },
        30_000
      );

      const { rows, count } = result;
      setShops(rows);
      setTotalCount(count);

      setWards((prev) => {
        const wardSet = new Set(prev);
        let added = false;
        for (const r of rows) {
          if (r.ward && !wardSet.has(r.ward)) {
            wardSet.add(r.ward);
            added = true;
          }
        }
        return added ? Array.from(wardSet).sort((a, b) => a.localeCompare(b)) : prev;
      });
      setCreators((prev) => {
        const creatorSet = new Set(prev);
        let added = false;
        for (const r of rows) {
          if (r.created_by && !creatorSet.has(r.created_by)) {
            creatorSet.add(r.created_by);
            added = true;
          }
        }
        return added ? Array.from(creatorSet).sort((a, b) => a.localeCompare(b)) : prev;
      });
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load shops.");
      setShops([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, wardFilter, createdByFilter, issueFrom, issueTo, page]);

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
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
    setCreatedByFilter("");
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
      invalidateCache("shops:");
      invalidateCache("admin:");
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
      invalidateCache("shops:");
      invalidateCache("admin:");
      showToast(`Reinstated ${reinstateTarget.uid}`, "success");
      setReinstateTarget(null);
      await fetchShops();
    } finally {
      setActionLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasFilters = Boolean(
    search || statusFilter || wardFilter || createdByFilter || issueFrom || issueTo
  );
  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(totalCount, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <MonthlyBackupBanner onOpenExport={() => setExportOpen(true)} />

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-[#171c1a]">Registered shops</h1>
          <p className="text-sm text-[#4a524e] mt-1">
            Issue Reference IDs, download QR letterpads, and monitor certificate validity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="h-10 inline-flex items-center gap-2 rounded-lg border border-[#171c1a]/15 bg-white px-4 text-sm font-medium text-[#171c1a] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#146c38]" strokeWidth={1.5} />
            <span>Export to Excel</span>
          </button>

          <Link
            href="/dashboard/shops/new"
            className="h-10 inline-flex items-center gap-2 rounded-lg bg-[#1a3b8b] px-4 text-sm font-medium text-white hover:bg-[#112966] transition-colors"
          >
            <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
            <span>Register shop</span>
          </Link>
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="shop-search" className="block text-xs font-medium text-[#4a524e] mb-1">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69726d]"
                strokeWidth={1.5}
              />
              <input
                id="shop-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Shop, owner, or HWMS ID"
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white pl-9 pr-3 text-sm text-[#171c1a] placeholder:text-[#69726d] focus:border-[#1a3b8b] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="status-filter"
              className="block text-xs font-medium text-[#4a524e] mb-1"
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
              className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm text-[#171c1a] focus:border-[#1a3b8b] focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>

          <div>
            <label htmlFor="ward-filter" className="block text-xs font-medium text-[#4a524e] mb-1">
              Ward / Building No
            </label>
            <select
              id="ward-filter"
              value={wardFilter}
              onChange={(e) => {
                setWardFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm text-[#171c1a] focus:border-[#1a3b8b] focus:outline-none"
            >
              <option value="">All wards</option>
              {wards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="creator-filter"
              className="block text-xs font-medium text-[#4a524e] mb-1"
            >
              Created by
            </label>
            <select
              id="creator-filter"
              value={createdByFilter}
              onChange={(e) => {
                setCreatedByFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm text-[#171c1a] focus:border-[#1a3b8b] focus:outline-none"
            >
              <option value="">All creators</option>
              {creators.map((c) => (
                <option key={c} value={c}>
                  {c}
                  {currentUserEmail && c === currentUserEmail ? " (You)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="issue-from" className="block text-xs font-medium text-[#4a524e] mb-1">
                Issued from
              </label>
              <input
                id="issue-from"
                type="date"
                value={issueFrom}
                onChange={(e) => {
                  setIssueFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-2.5 text-xs text-[#171c1a] tabular-nums focus:border-[#1a3b8b] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="issue-to" className="block text-xs font-medium text-[#4a524e] mb-1">
                Issued to
              </label>
              <input
                id="issue-to"
                type="date"
                value={issueTo}
                onChange={(e) => {
                  setIssueTo(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-2.5 text-xs text-[#171c1a] tabular-nums focus:border-[#1a3b8b] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1a3b8b] hover:underline cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" strokeWidth={1.5} />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Error State */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-xl border border-[#dc2626]/25 bg-[#fef2f2] p-4 flex items-center justify-between gap-4 text-sm text-[#991b1b]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Failed to load shops: {fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchShops()}
            className="h-8 rounded-md bg-[#991b1b] px-3 text-xs font-medium text-white hover:bg-[#7f1d1d] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-lg bg-[#f8fafc]" />
            ))}
          </div>
        ) : shops.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8fafc] text-[#69726d]">
              <Store className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-base font-medium text-[#171c1a]">No matching shops found</h2>
            <p className="text-sm text-[#4a524e] max-w-md mx-auto">
              {hasFilters
                ? "Adjust your search or filters to view more certificates"
                : "Register your first shop to issue a Reference ID and QR letterpad"}
            </p>
            {!hasFilters && (
              <Link
                href="/dashboard/shops/new"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1a3b8b] px-4 text-sm font-medium text-white hover:bg-[#112966] transition-colors"
              >
                <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
                Register shop
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                  <th className="px-4 py-3">Reference ID</th>
                  <th className="px-4 py-3">Shop and owner</th>
                  <th className="px-4 py-3">Ward</th>
                  <th className="px-4 py-3">Validity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Scans</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171c1a]/8 text-sm">
                {shops.map((shop) => (
                  <ShopTableRow
                    key={shop.id}
                    shop={shop}
                    staffRole={staffRole}
                    onRevoke={setRevokeTarget}
                    onReinstate={setReinstateTarget}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="border-t border-[#171c1a]/10 bg-[#f8fafc] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#4a524e]">
          <p className="tabular-nums">
            Showing <span className="font-medium text-[#171c1a]">{startItem}</span>–
            <span className="font-medium text-[#171c1a]">{endItem}</span> of{" "}
            <span className="font-medium text-[#171c1a]">{totalCount}</span> shops
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="h-9 inline-flex items-center gap-1 rounded-lg border border-[#171c1a]/15 bg-white px-3 font-medium text-[#171c1a] hover:bg-[#f1f5f9] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
              Prev
            </button>
            <span className="font-medium text-[#171c1a] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="h-9 inline-flex items-center gap-1 rounded-lg border border-[#171c1a]/15 bg-white px-3 font-medium text-[#171c1a] hover:bg-[#f1f5f9] disabled:opacity-50 transition-colors cursor-pointer"
            >
              Next
              <ChevronRight className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Revoke ${revokeTarget?.uid ?? ""}?`}
        description={`Revoking "${revokeTarget?.shop_name ?? ""}" immediately marks it REVOKED on public scans and blocks letterpad downloads.`}
        confirmLabel="Confirm revocation"
        variant="danger"
        requireReason
        reasonLabel="Revocation reason"
        reasonPlaceholder="e.g. Waste disposal violation / closed permanently"
        loading={actionLoading}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />

      <ConfirmDialog
        open={Boolean(reinstateTarget)}
        title={`Reinstate ${reinstateTarget?.uid ?? ""}?`}
        description={`Reinstating "${reinstateTarget?.shop_name ?? ""}" restores its clearance status based on valid-until date.`}
        confirmLabel="Confirm reinstate"
        variant="primary"
        loading={actionLoading}
        onCancel={() => setReinstateTarget(null)}
        onConfirm={handleConfirmReinstate}
      />

      {exportOpen && (
        <ExportCsvModal open={exportOpen} wards={wards} onClose={() => setExportOpen(false)} />
      )}
    </div>
  );
}
