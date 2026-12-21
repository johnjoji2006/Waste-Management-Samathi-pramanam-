"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Users,
  ShieldBan,
  ScrollText,
  Activity,
  UserPlus,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ArrowLeft,
  FileText,
  Archive,
  Clock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  AUDIT_LOG_COLUMNS,
  REVOCATION_SHOP_COLUMNS,
  STAFF_COLUMNS,
} from "@/lib/supabase/queries";
import { getCachedOrFetch, invalidateCache } from "@/lib/cache/client-cache";
import { staffCreateSchema, type StaffCreateInput } from "@/lib/domain/validation";
import { formatDateIndian } from "@/lib/domain/status";
import type {
  AuditAction,
  AuditLogEntry,
  RecycleBinShopItem,
  RevocationShopItem,
  ScanAnomalyRow,
  StaffMember,
} from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { ConfirmDialog } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

const LetterpadSettingsTab = dynamic(
  () =>
    import("@/components/admin/LetterpadSettingsTab").then(
      (mod) => mod.LetterpadSettingsTab
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[520px] rounded-xl border border-[#171c1a]/10 bg-white animate-pulse" />
    ),
  }
);

type AdminTab = "staff" | "revocations" | "recycle_bin" | "audit" | "analytics" | "letterpad";

interface AdminStats {
  totalShops: number;
  activeShops: number;
  expiredShops: number;
  revokedShops: number;
  totalScans: number;
}

interface AdminDashboardClientProps {
  currentAdminEmail: string;
  initialStats: AdminStats;
}

const AUDIT_PAGE_SIZE = 25;

export function AdminDashboardClient({
  currentAdminEmail,
  initialStats,
}: AdminDashboardClientProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<AdminTab>("staff");

  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [removeTarget, setRemoveTarget] = useState<StaffMember | null>(null);
  const [staffBusy, setStaffBusy] = useState(false);

  const [shopQuery, setShopQuery] = useState("");
  const [debouncedShopQuery, setDebouncedShopQuery] = useState("");
  const [revocationShops, setRevocationShops] = useState<RevocationShopItem[]>([]);
  const [revocationLoading, setRevocationLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<RevocationShopItem | null>(null);
  const [reinstateTarget, setReinstateTarget] = useState<RevocationShopItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RevocationShopItem | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  const [recycleShops, setRecycleShops] = useState<RecycleBinShopItem[]>([]);
  const [recycleLoadedAt, setRecycleLoadedAt] = useState<number>(() => Date.now());
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [recycleMigrationMissing, setRecycleMigrationMissing] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<RecycleBinShopItem | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<RecycleBinShopItem | null>(null);
  const [recycleBusy, setRecycleBusy] = useState(false);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditAction, setAuditAction] = useState<"" | AuditAction>("");
  const [auditActor, setAuditActor] = useState("");
  const [debouncedAuditActor, setDebouncedAuditActor] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  const defaultTotalThreshold = Number(process.env.NEXT_PUBLIC_SCAN_TOTAL_THRESHOLD || "50");
  const default24hThreshold = Number(process.env.NEXT_PUBLIC_SCAN_24H_THRESHOLD || "15");
  const [totalThreshold, setTotalThreshold] = useState(
    Number.isFinite(defaultTotalThreshold) ? defaultTotalThreshold : 50
  );
  const [spike24hThreshold, setSpike24hThreshold] = useState(
    Number.isFinite(default24hThreshold) ? default24hThreshold : 15
  );
  const [anomalies, setAnomalies] = useState<ScanAnomalyRow[]>([]);
  const [anomaliesLoading, setAnomaliesLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset: resetStaffForm,
    formState: { errors: staffErrors, isSubmitting: addingStaff },
  } = useForm<StaffCreateInput>({
    resolver: zodResolver(staffCreateSchema),
    defaultValues: { email: "", full_name: "", role: "creator" },
  });

  const loadStaff = useCallback(async () => {
    setStaffLoading(true);
    try {
      const data = await getCachedOrFetch(
        "admin:staff",
        async () => {
          const supabase = createClient();
          const { data: rows, error } = await supabase
            .from("staff")
            .select(STAFF_COLUMNS)
            .order("created_at", { ascending: true })
            .limit(200);
          if (error) {
            throw new Error(error.message);
          }
          return (rows ?? []) as StaffMember[];
        },
        60_000
      );
      setStaffList(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load staff.", "error");
    } finally {
      setStaffLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (shopQuery === debouncedShopQuery) return;
    const t = setTimeout(() => setDebouncedShopQuery(shopQuery), 250);
    return () => clearTimeout(t);
  }, [shopQuery, debouncedShopQuery]);

  useEffect(() => {
    if (auditActor === debouncedAuditActor) return;
    const t = setTimeout(() => setDebouncedAuditActor(auditActor), 250);
    return () => clearTimeout(t);
  }, [auditActor, debouncedAuditActor]);

  const loadRevocationShops = useCallback(async () => {
    const trimmedQ = debouncedShopQuery.trim();
    const cacheKey = `admin:revocations:${trimmedQ}`;
    setRevocationLoading(true);
    try {
      const data = await getCachedOrFetch(
        cacheKey,
        async () => {
          const supabase = createClient();
          let query = supabase
            .from("shops_with_status")
            .select(REVOCATION_SHOP_COLUMNS)
            .order("updated_at", { ascending: false })
            .limit(40);

          if (trimmedQ) {
            const safeQ = trimmedQ.replace(/[,()%*]/g, " ");
            query = query.or(
              `uid.ilike.%${safeQ}%,shop_name.ilike.%${safeQ}%,owner_name.ilike.%${safeQ}%`
            );
          } else {
            query = query.eq("status", "revoked");
          }

          const { data: rows, error } = await query;
          if (error) {
            throw new Error(error.message);
          }
          return (rows ?? []) as RevocationShopItem[];
        },
        30_000
      );
      setRevocationShops(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load shops.", "error");
    } finally {
      setRevocationLoading(false);
    }
  }, [debouncedShopQuery, showToast]);

  const loadAuditLogs = useCallback(async () => {
    const trimmedActor = debouncedAuditActor.trim();
    const cacheKey = `admin:audit:${auditAction}:${trimmedActor}:${auditFrom}:${auditTo}:${auditPage}`;
    setAuditLoading(true);
    try {
      const result = await getCachedOrFetch(
        cacheKey,
        async () => {
          const supabase = createClient();
          let query = supabase
            .from("audit_log")
            .select(AUDIT_LOG_COLUMNS, { count: "exact" })
            .order("created_at", { ascending: false });

          if (auditAction) {
            query = query.eq("action", auditAction);
          }
          if (trimmedActor) {
            query = query.ilike("actor_email", `%${trimmedActor}%`);
          }
          if (auditFrom) {
            query = query.gte("created_at", `${auditFrom}T00:00:00+05:30`);
          }
          if (auditTo) {
            query = query.lte("created_at", `${auditTo}T23:59:59+05:30`);
          }

          const fromIdx = (auditPage - 1) * AUDIT_PAGE_SIZE;
          const toIdx = fromIdx + AUDIT_PAGE_SIZE - 1;
          query = query.range(fromIdx, toIdx);

          const { data: rows, count, error } = await query;
          if (error) {
            throw new Error(error.message);
          }
          return {
            rows: (rows ?? []) as AuditLogEntry[],
            count: count ?? 0,
          };
        },
        30_000
      );
      setAuditLogs(result.rows);
      setAuditTotal(result.count);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load audit log.", "error");
    } finally {
      setAuditLoading(false);
    }
  }, [auditAction, debouncedAuditActor, auditFrom, auditTo, auditPage, showToast]);

  const loadAnomalies = useCallback(async () => {
    const cacheKey = `admin:anomalies:${totalThreshold}:${spike24hThreshold}`;
    setAnomaliesLoading(true);
    try {
      const data = await getCachedOrFetch(
        cacheKey,
        async () => {
          const supabase = createClient();
          const { data: rows, error } = await supabase.rpc("get_scan_anomalies", {
            p_total_threshold: totalThreshold,
            p_spike_24h_threshold: spike24hThreshold,
          });
          if (error) {
            throw new Error(error.message);
          }
          return (rows ?? []) as ScanAnomalyRow[];
        },
        60_000
      );
      setAnomalies(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load scan analytics.", "error");
    } finally {
      setAnomaliesLoading(false);
    }
  }, [totalThreshold, spike24hThreshold, showToast]);

  const loadRecycleBin = useCallback(async () => {
    setRecycleLoading(true);
    setRecycleMigrationMissing(false);
    try {
      const data = await getCachedOrFetch(
        "admin:recycle_bin",
        async () => {
          const supabase = createClient();
          const { data: rows, error } = await supabase.rpc("get_recycle_bin_shops");
          if (error) {
            throw new Error(error.message);
          }
          return (rows ?? []) as RecycleBinShopItem[];
        },
        30_000
      );
      setRecycleShops(data);
      setRecycleLoadedAt(Date.now());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load recycle bin.";
      if (msg.includes("get_recycle_bin_shops") || msg.includes("deleted_at")) {
        setRecycleMigrationMissing(true);
      } else {
        showToast(msg, "error");
      }
      setRecycleShops([]);
    } finally {
      setRecycleLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (tab === "staff") void loadStaff();
      if (tab === "revocations") void loadRevocationShops();
      if (tab === "recycle_bin") void loadRecycleBin();
      if (tab === "audit") void loadAuditLogs();
      if (tab === "analytics") void loadAnomalies();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, loadStaff, loadRevocationShops, loadRecycleBin, loadAuditLogs, loadAnomalies]);

  async function handleAddStaff(values: StaffCreateInput) {
    const supabase = createClient();
    const { error } = await supabase.from("staff").insert({
      email: values.email.toLowerCase(),
      full_name: values.full_name,
      role: values.role,
      is_active: true,
    });
    if (error) {
      showToast(error.message, "error");
      return;
    }
    invalidateCache("admin:staff");
    invalidateCache("admin:audit:");
    showToast(`Added ${values.email} to staff allowlist.`, "success");
    resetStaffForm({ email: "", full_name: "", role: "creator" });
    await loadStaff();
  }

  async function handleToggleActive(member: StaffMember) {
    if (member.email === currentAdminEmail) {
      showToast("You cannot deactivate your own account.", "warning");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from("staff")
      .update({ is_active: !member.is_active })
      .eq("id", member.id);
    if (error) {
      showToast(error.message, "error");
      return;
    }
    invalidateCache("admin:staff");
    invalidateCache("admin:audit:");
    showToast(`${member.email} is now ${!member.is_active ? "active" : "deactivated"}.`, "success");
    await loadStaff();
  }

  async function handleConfirmRemoveStaff() {
    if (!removeTarget) return;
    setStaffBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("staff").delete().eq("id", removeTarget.id);
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:staff");
      invalidateCache("admin:audit:");
      showToast(`Removed ${removeTarget.email} from allowlist.`, "warning");
      setRemoveTarget(null);
      await loadStaff();
    } finally {
      setStaffBusy(false);
    }
  }

  async function handleConfirmRevoke(reason?: string) {
    if (!revokeTarget || !reason) return;
    setStatusBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("revoke_shop", {
        p_shop_id: revokeTarget.id,
        p_reason: reason,
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:revocations:");
      invalidateCache("admin:audit:");
      invalidateCache("shops:");
      showToast(`Revoked ${revokeTarget.uid}.`, "warning");
      setRevokeTarget(null);
      await loadRevocationShops();
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleConfirmReinstate() {
    if (!reinstateTarget) return;
    setStatusBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reinstate_shop", {
        p_shop_id: reinstateTarget.id,
        p_reason: "Reinstated in Super Admin console",
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:revocations:");
      invalidateCache("admin:audit:");
      invalidateCache("shops:");
      showToast(`Reinstated ${reinstateTarget.uid}.`, "success");
      setReinstateTarget(null);
      await loadRevocationShops();
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleConfirmDeleteShop(reason?: string) {
    if (!deleteTarget || !reason) return;
    setStatusBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("soft_delete_shop", {
        p_shop_id: deleteTarget.id,
        p_reason: reason,
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:revocations:");
      invalidateCache("admin:recycle_bin");
      invalidateCache("admin:audit:");
      invalidateCache("shops:");
      showToast(`Moved ${deleteTarget.uid} to Recycle Bin (auto-deletes in 60 days).`, "warning");
      setDeleteTarget(null);
      await loadRevocationShops();
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleConfirmRestoreShop() {
    if (!restoreTarget) return;
    setRecycleBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("restore_shop", {
        p_shop_id: restoreTarget.id,
        p_reason: "Restored from Recycle Bin",
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:recycle_bin");
      invalidateCache("admin:revocations:");
      invalidateCache("admin:audit:");
      invalidateCache("shops:");
      showToast(`Restored ${restoreTarget.uid} back to Revoked certificates.`, "success");
      setRestoreTarget(null);
      await loadRecycleBin();
    } finally {
      setRecycleBusy(false);
    }
  }

  async function handleConfirmPurgeShop() {
    if (!purgeTarget) return;
    setRecycleBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("purge_shop", {
        p_shop_id: purgeTarget.id,
        p_reason: "Permanently deleted from Recycle Bin by Super Admin",
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      invalidateCache("admin:recycle_bin");
      invalidateCache("admin:audit:");
      showToast(`Permanently deleted ${purgeTarget.uid}.`, "warning");
      setPurgeTarget(null);
      await loadRecycleBin();
    } finally {
      setRecycleBusy(false);
    }
  }

  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / AUDIT_PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-[#171c1a]">Super admin console</h1>
          <p className="text-sm text-[#4a524e] mt-1">
            Manage the staff allowlist, revoke certificates, inspect the audit log, and review scan
            anomalies
          </p>
        </div>

        <Link
          href="/dashboard"
          className="h-10 inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-[#171c1a]/15 bg-white px-4 text-sm font-medium text-[#171c1a] hover:bg-[#f1f5f9] transition-colors shrink-0"
        >
          <ArrowLeft className="h-4 w-4 text-[#4a524e]" strokeWidth={1.5} />
          <span>Back to Shops</span>
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["Total shops", initialStats.totalShops, "text-[#171c1a]"],
          ["Active", initialStats.activeShops, "text-[#146c38]"],
          ["Expired", initialStats.expiredShops, "text-[#92400e]"],
          ["Revoked", initialStats.revokedShops, "text-[#991b1b]"],
          ["Total scans", initialStats.totalScans, "text-[#1a3b8b]"],
        ].map(([label, val, color]) => (
          <div key={String(label)} className="rounded-xl border border-[#171c1a]/10 bg-white p-4">
            <p className="text-xs text-[#69726d]">{label}</p>
            <p className={`mt-1 text-2xl font-medium tabular-nums ${color}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#171c1a]/10 pb-3">
        {(
          [
            ["staff", "Staff allowlist", Users],
            ["revocations", "Revoke / reinstate", ShieldBan],
            ["recycle_bin", "Recycle bin", Archive],
            ["audit", "Audit log", ScrollText],
            ["analytics", "Scan anomalies", Activity],
            ["letterpad", "Letterpad template", FileText],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`h-10 inline-flex items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors cursor-pointer ${
              tab === key
                ? "bg-[#171c1a] text-white"
                : "bg-white border border-[#171c1a]/15 text-[#4a524e] hover:bg-[#f1f5f9] hover:text-[#171c1a]"
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Staff Allowlist */}
      {tab === "staff" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmit(handleAddStaff)}
            className="rounded-xl border border-[#171c1a]/10 bg-white p-5 space-y-4"
            noValidate
          >
            <h2 className="text-base font-medium text-[#171c1a] flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#4a524e]" strokeWidth={1.5} />
              Add authorized staff member
            </h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="staff-email"
                  className="block text-xs font-medium text-[#4a524e] mb-1"
                >
                  Google email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  {...register("email")}
                  placeholder="staff.member@gmail.com"
                  className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
                />
                {staffErrors.email && (
                  <p className="mt-1 text-xs text-[#991b1b]">{staffErrors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="staff-name"
                  className="block text-xs font-medium text-[#4a524e] mb-1"
                >
                  Full name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  {...register("full_name")}
                  placeholder="Anitha Menon"
                  className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
                />
                {staffErrors.full_name && (
                  <p className="mt-1 text-xs text-[#991b1b]">{staffErrors.full_name.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="staff-role"
                  className="block text-xs font-medium text-[#4a524e] mb-1"
                >
                  Role
                </label>
                <div className="flex gap-2">
                  <select
                    id="staff-role"
                    {...register("role")}
                    className="flex-1 h-10 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
                  >
                    <option value="creator">Creator</option>
                  </select>
                  <button
                    type="submit"
                    disabled={addingStaff}
                    className="h-10 rounded-lg bg-[#1a3b8b] px-4 text-sm font-medium text-white hover:bg-[#112966] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {addingStaff ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      "Add"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
            {staffLoading ? (
              <div className="p-6 space-y-3">
                <div className="h-10 rounded-lg bg-[#f8fafc]" />
                <div className="h-10 rounded-lg bg-[#f8fafc]" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                      <th className="px-4 py-3">Staff member</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Added</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171c1a]/8">
                    {staffList.map((member) => {
                      const isSelf = member.email === currentAdminEmail;
                      return (
                        <tr key={member.id} className="hover:bg-[#f8fafc]/60">
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#171c1a]">
                              {member.full_name} {isSelf && "(You)"}
                            </p>
                            <p className="text-xs text-[#69726d]">{member.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${
                                member.role === "super_admin"
                                  ? "border-[#1a3b8b]/25 bg-[#eef2ff] text-[#1a3b8b]"
                                  : "border-[#171c1a]/15 bg-[#f8fafc] text-[#4a524e]"
                              }`}
                            >
                              {member.role === "super_admin" ? "Super admin" : "Creator"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => void handleToggleActive(member)}
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                                member.is_active
                                  ? "border-[#16a34a]/25 bg-[#16a34a]/10 text-[#146c38]"
                                  : "border-[#171c1a]/15 bg-[#f1f5f9] text-[#4a524e]"
                              }`}
                            >
                              {member.is_active ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#69726d] tabular-nums">
                            {formatDateIndian(member.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setRemoveTarget(member)}
                              title={isSelf ? "Cannot delete yourself" : "Remove staff"}
                              className="h-8 inline-flex items-center gap-1 rounded-md border border-[#dc2626]/25 bg-[#fef2f2] px-2.5 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Revoke / Reinstate Certificates */}
      {tab === "revocations" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69726d]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="Search by UID or shop name"
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 pl-9 pr-3 text-sm focus:border-[#1a3b8b] focus:outline-none"
              />
            </div>
            <p className="text-xs text-[#69726d]">
              Showing {shopQuery.trim() ? "search matches" : "currently revoked certificates"}
            </p>
          </div>

          <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
            {revocationLoading ? (
              <div className="p-6 h-32 bg-[#f8fafc]" />
            ) : revocationShops.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#4a524e]">
                {shopQuery.trim()
                  ? "No shops matched your query"
                  : "No certificates are currently revoked"}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Revocation reason</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171c1a]/8">
                    {revocationShops.map((shop) => (
                      <tr key={shop.id} className="hover:bg-[#f8fafc]/60">
                        <td className="px-4 py-3 font-mono font-medium text-[#1a3b8b] tabular-nums">
                          <Link href={`/dashboard/shops/${shop.id}`} className="hover:underline">
                            {shop.uid}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#171c1a]">{shop.shop_name}</p>
                          <p className="text-xs text-[#69726d]">{shop.ward}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={shop.computed_status} label={shop.computed_status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4a524e] max-w-xs">
                          {shop.revoked_reason || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {shop.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(shop)}
                              className="h-8 inline-flex items-center gap-1 rounded-md border border-[#dc2626]/25 bg-[#fef2f2] px-3 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                            >
                              <ShieldBan className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Revoke
                            </button>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setReinstateTarget(shop)}
                                className="h-8 inline-flex items-center gap-1 rounded-md border border-[#16a34a]/25 bg-[#16a34a]/10 px-3 text-xs font-medium text-[#146c38] hover:bg-[#16a34a]/20 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Reinstate
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(shop)}
                                className="h-8 inline-flex items-center gap-1 rounded-md border border-[#dc2626]/25 bg-[#fef2f2] px-3 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Recycle Bin (60-day auto-delete) */}
      {tab === "recycle_bin" && (
        <div className="space-y-4">
          {recycleMigrationMissing && (
            <div
              role="alert"
              className="rounded-xl border border-[#d97706]/35 bg-[#fffbeb] p-4 text-sm text-[#92400e] flex gap-3"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-1">
                <p className="font-semibold">Run SQL migration in Supabase to enable Recycle Bin</p>
                <p className="text-xs leading-relaxed">
                  Execute{" "}
                  <code className="font-mono">
                    supabase/migrations/202612210009_recycle_bin_and_delete.sql
                  </code>{" "}
                  in your Supabase SQL Editor to enable Super Admin soft-delete, audit reasons, and
                  60-day automatic purge.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-[#171c1a] font-medium">
              <Clock className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
              <span>Deleted certificates are permanently removed after 60 days</span>
            </div>
            <p className="text-xs text-[#69726d]">
              {recycleShops.length} {recycleShops.length === 1 ? "item" : "items"} in recycle bin
            </p>
          </div>

          <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
            {recycleLoading ? (
              <div className="p-6 h-32 bg-[#f8fafc]" />
            ) : recycleShops.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#4a524e]">
                Recycle bin is empty
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Deletion reason</th>
                      <th className="px-4 py-3">Deleted by</th>
                      <th className="px-4 py-3">Auto-delete</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171c1a]/8">
                    {recycleShops.map((shop) => {
                      const daysLeft = Math.max(
                        0,
                        Math.ceil(
                          (new Date(shop.purge_at).getTime() - recycleLoadedAt) / (1000 * 60 * 60 * 24)
                        )
                      );
                      return (
                        <tr key={shop.id} className="hover:bg-[#f8fafc]/60">
                          <td className="px-4 py-3 font-mono font-medium text-[#1a3b8b] tabular-nums whitespace-nowrap">
                            {shop.uid}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#171c1a]">{shop.shop_name}</p>
                            <p className="text-xs text-[#69726d]">
                              {shop.owner_name} • {shop.ward}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#4a524e] max-w-xs">
                            {shop.delete_reason || "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#4a524e]">
                            <p>{shop.deleted_by || "—"}</p>
                            <p className="text-[11px] text-[#69726d] tabular-nums">
                              {formatDateIndian(shop.deleted_at)}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md border border-[#d97706]/30 bg-[#fffbeb] px-2 py-0.5 text-xs font-medium text-[#92400e] tabular-nums">
                              {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setRestoreTarget(shop)}
                                className="h-8 inline-flex items-center gap-1 rounded-md border border-[#16a34a]/25 bg-[#16a34a]/10 px-3 text-xs font-medium text-[#146c38] hover:bg-[#16a34a]/20 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Restore
                              </button>
                              <button
                                type="button"
                                onClick={() => setPurgeTarget(shop)}
                                className="h-8 inline-flex items-center gap-1 rounded-md border border-[#dc2626]/25 bg-[#fef2f2] px-3 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Delete permanently
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Read-only Immutable Audit Log */}
      {tab === "audit" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 grid gap-3 sm:grid-cols-4">
            <div>
              <label
                htmlFor="audit-action"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                Action
              </label>
              <select
                id="audit-action"
                value={auditAction}
                onChange={(e) => {
                  setAuditAction(e.target.value as "" | AuditAction);
                  setAuditPage(1);
                }}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-sm"
              >
                <option value="">All actions</option>
                <option value="create">create</option>
                <option value="update">update</option>
                <option value="revoke">revoke</option>
                <option value="reinstate">reinstate</option>
                <option value="delete">delete</option>
                <option value="restore">restore</option>
                <option value="purge">purge</option>
                <option value="export">export</option>
                <option value="staff_change">staff_change</option>
                <option value="login_denied">login_denied</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="audit-actor"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                Actor email
              </label>
              <input
                id="audit-actor"
                type="text"
                value={auditActor}
                onChange={(e) => {
                  setAuditActor(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Filter by email"
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="audit-from" className="block text-xs font-medium text-[#4a524e] mb-1">
                From date
              </label>
              <input
                id="audit-from"
                type="date"
                value={auditFrom}
                onChange={(e) => {
                  setAuditFrom(e.target.value);
                  setAuditPage(1);
                }}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="audit-to" className="block text-xs font-medium text-[#4a524e] mb-1">
                To date
              </label>
              <input
                id="audit-to"
                type="date"
                value={auditTo}
                onChange={(e) => {
                  setAuditTo(e.target.value);
                  setAuditPage(1);
                }}
                className="w-full h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
            {auditLoading ? (
              <div className="p-6 h-40 bg-[#f8fafc]" />
            ) : auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#4a524e]">
                No audit log entries match your filters
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                      <th className="px-4 py-3">Timestamp (UTC)</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Entity / ID</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171c1a]/8">
                    {auditLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#f8fafc]/60 align-top">
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-[#69726d] tabular-nums">
                          {new Date(entry.created_at).toISOString().replace("T", " ").slice(0, 19)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                              entry.action === "login_denied" ||
                              entry.action === "revoke" ||
                              entry.action === "delete" ||
                              entry.action === "purge"
                                ? "border-[#dc2626]/25 bg-[#fef2f2] text-[#991b1b]"
                                : entry.action === "restore" || entry.action === "reinstate"
                                  ? "border-[#16a34a]/25 bg-[#16a34a]/10 text-[#146c38]"
                                  : entry.action === "export"
                                    ? "border-[#d97706]/30 bg-[#fffbeb] text-[#92400e]"
                                    : "border-[#171c1a]/10 bg-[#f8fafc] text-[#171c1a]"
                            }`}
                          >
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#171c1a] whitespace-nowrap">
                          {entry.entity}
                          {entry.entity_id ? ` / ${entry.entity_id}` : ""}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4a524e]">{entry.actor_email}</td>
                        <td className="px-4 py-3 font-mono text-xs text-[#69726d] max-w-md break-all">
                          {JSON.stringify(entry.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-[#171c1a]/10 bg-[#f8fafc] px-4 py-3 flex items-center justify-between text-xs text-[#4a524e] tabular-nums">
              <span>{auditTotal} audit events (insert-only)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  disabled={auditPage <= 1}
                  className="h-8 inline-flex items-center gap-1 rounded-md border border-[#171c1a]/15 bg-white px-2.5 font-medium disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Prev
                </button>
                <span>
                  Page {auditPage} / {auditTotalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                  disabled={auditPage >= auditTotalPages}
                  className="h-8 inline-flex items-center gap-1 rounded-md border border-[#171c1a]/15 bg-white px-2.5 font-medium disabled:opacity-50 cursor-pointer"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Scan Analytics & Anomalies */}
      {tab === "analytics" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#171c1a]/10 bg-white p-4 flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="threshold-total"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                Total scan threshold
              </label>
              <input
                id="threshold-total"
                type="number"
                min={1}
                value={totalThreshold}
                onChange={(e) => setTotalThreshold(Math.max(1, Number(e.target.value) || 1))}
                className="w-36 h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="threshold-24h"
                className="block text-xs font-medium text-[#4a524e] mb-1"
              >
                24-hour spike threshold
              </label>
              <input
                id="threshold-24h"
                type="number"
                min={1}
                value={spike24hThreshold}
                onChange={(e) => setSpike24hThreshold(Math.max(1, Number(e.target.value) || 1))}
                className="w-36 h-10 rounded-lg border border-[#171c1a]/15 px-3 text-sm tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadAnomalies()}
              className="h-10 rounded-lg bg-[#1a3b8b] px-4 text-sm font-medium text-white hover:bg-[#112966] transition-colors cursor-pointer"
            >
              Refresh analysis
            </button>
          </div>

          <div className="rounded-xl border border-[#171c1a]/10 bg-white overflow-hidden">
            {anomaliesLoading ? (
              <div className="p-6 h-32 bg-[#f8fafc]" />
            ) : anomalies.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#4a524e]">
                No certificates exceed {totalThreshold} total scans or {spike24hThreshold} scans in
                the last 24 hours
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#171c1a]/10 bg-[#f8fafc] text-xs font-medium text-[#4a524e]">
                      <th className="px-4 py-3">Flag</th>
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Scans (24h)</th>
                      <th className="px-4 py-3 text-right">Total scans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171c1a]/8">
                    {anomalies.map((row) => (
                      <tr key={row.id} className="hover:bg-[#f8fafc]/60">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#d97706]/30 bg-[#fffbeb] text-[#92400e] px-2 py-0.5 text-xs font-medium">
                            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                            {row.scans_last_24h >= spike24hThreshold ? "24h spike" : "High total"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-[#1a3b8b] tabular-nums">
                          <Link href={`/dashboard/shops/${row.id}`} className="hover:underline">
                            {row.uid}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#171c1a]">{row.shop_name}</p>
                          <p className="text-xs text-[#69726d]">{row.ward}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.computed_status} label={row.computed_status} />
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-[#92400e] tabular-nums">
                          {row.scans_last_24h}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-[#171c1a] tabular-nums">
                          {row.scan_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Letterpad Template Editor */}
      {tab === "letterpad" && <LetterpadSettingsTab />}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget?.email ?? ""}?`}
        description="Removing this staff member from the allowlist immediately blocks their dashboard access."
        confirmLabel="Remove staff"
        variant="danger"
        loading={staffBusy}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemoveStaff}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Revoke ${revokeTarget?.uid ?? ""}?`}
        description={`Revoking "${revokeTarget?.shop_name ?? ""}" immediately marks it REVOKED on public QR verification.`}
        confirmLabel="Confirm revocation"
        variant="danger"
        requireReason
        reasonLabel="Revocation reason"
        loading={statusBusy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />

      <ConfirmDialog
        open={Boolean(reinstateTarget)}
        title={`Reinstate ${reinstateTarget?.uid ?? ""}?`}
        description={`Reinstating "${reinstateTarget?.shop_name ?? ""}" restores its clearance status based on valid-until date.`}
        confirmLabel="Confirm reinstate"
        variant="primary"
        loading={statusBusy}
        onCancel={() => setReinstateTarget(null)}
        onConfirm={handleConfirmReinstate}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.uid ?? ""}?`}
        description={`Deleting "${deleteTarget?.shop_name ?? ""}" moves it to the Recycle Bin and hides it from public verification. It will be permanently deleted after 60 days.`}
        confirmLabel="Confirm delete"
        variant="danger"
        requireReason
        reasonLabel="Deletion reason"
        reasonPlaceholder="Enter reason for deleting this revoked certificate..."
        loading={statusBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteShop}
      />

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title={`Restore ${restoreTarget?.uid ?? ""}?`}
        description={`Restoring "${restoreTarget?.shop_name ?? ""}" moves it back out of the Recycle Bin into Revoked certificates.`}
        confirmLabel="Confirm restore"
        variant="primary"
        loading={recycleBusy}
        onCancel={() => setRestoreTarget(null)}
        onConfirm={handleConfirmRestoreShop}
      />

      <ConfirmDialog
        open={Boolean(purgeTarget)}
        title={`Permanently delete ${purgeTarget?.uid ?? ""}?`}
        description={`This will permanently erase "${purgeTarget?.shop_name ?? ""}" from the database. This action cannot be undone.`}
        confirmLabel="Delete permanently"
        variant="danger"
        loading={recycleBusy}
        onCancel={() => setPurgeTarget(null)}
        onConfirm={handleConfirmPurgeShop}
      />
    </div>
  );
}
