"use client";

import { useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { staffCreateSchema, type StaffCreateInput } from "@/lib/domain/validation";
import { formatDateIndian } from "@/lib/domain/status";
import type {
  AuditAction,
  AuditLogEntry,
  ScanAnomalyRow,
  ShopWithStatus,
  StaffMember,
  StaffRole,
} from "@/types/database";
import { StatusBadge } from "@/components/public/StatusBadge";
import { ConfirmDialog } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

type AdminTab = "staff" | "revocations" | "audit" | "analytics";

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

  // Staff state
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [removeTarget, setRemoveTarget] = useState<StaffMember | null>(null);
  const [staffBusy, setStaffBusy] = useState(false);

  // Revocation tab state
  const [shopQuery, setShopQuery] = useState("");
  const [revocationShops, setRevocationShops] = useState<ShopWithStatus[]>([]);
  const [revocationLoading, setRevocationLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ShopWithStatus | null>(null);
  const [reinstateTarget, setReinstateTarget] = useState<ShopWithStatus | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  // Audit log state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditAction, setAuditAction] = useState<"" | AuditAction>("");
  const [auditActor, setAuditActor] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  // Scan anomalies state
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
      const supabase = createClient();
      const { data, error } = await supabase
        .from("staff")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      setStaffList((data ?? []) as StaffMember[]);
    } finally {
      setStaffLoading(false);
    }
  }, [showToast]);

  const loadRevocationShops = useCallback(async () => {
    setRevocationLoading(true);
    try {
      const supabase = createClient();
      let query = supabase
        .from("shops_with_status")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(40);

      if (shopQuery.trim()) {
        const safeQ = shopQuery.trim().replace(/[,()%*]/g, " ");
        query = query.or(
          `uid.ilike.%${safeQ}%,shop_name.ilike.%${safeQ}%,owner_name.ilike.%${safeQ}%`
        );
      } else {
        query = query.eq("status", "revoked");
      }

      const { data, error } = await query;
      if (error) {
        showToast(error.message, "error");
        return;
      }
      setRevocationShops((data ?? []) as ShopWithStatus[]);
    } finally {
      setRevocationLoading(false);
    }
  }, [shopQuery, showToast]);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const supabase = createClient();
      let query = supabase
        .from("audit_log")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      if (auditAction) {
        query = query.eq("action", auditAction);
      }
      if (auditActor.trim()) {
        query = query.ilike("actor_email", `%${auditActor.trim()}%`);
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

      const { data, count, error } = await query;
      if (error) {
        showToast(error.message, "error");
        return;
      }
      setAuditLogs((data ?? []) as AuditLogEntry[]);
      setAuditTotal(count ?? 0);
    } finally {
      setAuditLoading(false);
    }
  }, [auditAction, auditActor, auditFrom, auditTo, auditPage, showToast]);

  const loadAnomalies = useCallback(async () => {
    setAnomaliesLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("get_scan_anomalies", {
        p_total_threshold: totalThreshold,
        p_spike_24h_threshold: spike24hThreshold,
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      setAnomalies((data ?? []) as ScanAnomalyRow[]);
    } finally {
      setAnomaliesLoading(false);
    }
  }, [totalThreshold, spike24hThreshold, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (tab === "staff") void loadStaff();
      if (tab === "revocations") void loadRevocationShops();
      if (tab === "audit") void loadAuditLogs();
      if (tab === "analytics") void loadAnomalies();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, loadStaff, loadRevocationShops, loadAuditLogs, loadAnomalies]);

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
    showToast(`Added ${values.email} to staff allowlist.`, "success");
    resetStaffForm({ email: "", full_name: "", role: "creator" });
    await loadStaff();
  }

  async function handleRoleChange(member: StaffMember, newRole: StaffRole) {
    if (member.email === currentAdminEmail) {
      showToast("You cannot change your own role.", "warning");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("staff").update({ role: newRole }).eq("id", member.id);
    if (error) {
      showToast(error.message, "error");
      return;
    }
    showToast(`Updated role for ${member.email} to ${newRole}.`, "success");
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
      showToast(`Reinstated ${reinstateTarget.uid}.`, "success");
      setReinstateTarget(null);
      await loadRevocationShops();
    } finally {
      setStatusBusy(false);
    }
  }

  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / AUDIT_PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Super Admin Console</h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage the staff allowlist, revoke or reinstate certificates, inspect the immutable audit
          log, and review scan anomalies.
        </p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["Total Shops", initialStats.totalShops, "text-slate-900"],
          ["Active", initialStats.activeShops, "text-emerald-700"],
          ["Expired", initialStats.expiredShops, "text-amber-700"],
          ["Revoked", initialStats.revokedShops, "text-red-700"],
          ["Total Scans", initialStats.totalScans, "text-teal-700"],
        ].map(([label, val, color]) => (
          <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
            <p className={`mt-1 text-2xl font-extrabold ${color}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["staff", "Staff Allowlist", Users],
            ["revocations", "Revoke / Reinstate", ShieldBan],
            ["audit", "Audit Log", ScrollText],
            ["analytics", "Scan Anomalies", Activity],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer min-h-[42px] ${
              tab === key
                ? "bg-teal-700 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Staff Allowlist */}
      {tab === "staff" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmit(handleAddStaff)}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            noValidate
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-teal-700" />
              Add Authorized Staff Member
            </h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="staff-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Google Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  {...register("email")}
                  placeholder="staff.member@gmail.com"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
                />
                {staffErrors.email && (
                  <p className="mt-1 text-xs text-red-700">{staffErrors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="staff-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  {...register("full_name")}
                  placeholder="e.g. Anitha Menon"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
                />
                {staffErrors.full_name && (
                  <p className="mt-1 text-xs text-red-700">{staffErrors.full_name.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="staff-role"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Role
                </label>
                <div className="flex gap-2">
                  <select
                    id="staff-role"
                    {...register("role")}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    <option value="creator">Creator</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <button
                    type="submit"
                    disabled={addingStaff}
                    className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer min-h-[42px]"
                  >
                    {addingStaff ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {staffLoading ? (
              <div className="p-6 space-y-3">
                <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Staff Member</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Added</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {staffList.map((member) => {
                      const isSelf = member.email === currentAdminEmail;
                      return (
                        <tr key={member.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {member.full_name} {isSelf && "(You)"}
                            </p>
                            <p className="text-xs text-slate-600">{member.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Role for ${member.email}`}
                              value={member.role}
                              disabled={isSelf}
                              onChange={(e) =>
                                void handleRoleChange(member, e.target.value as StaffRole)
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                            >
                              <option value="creator">creator</option>
                              <option value="super_admin">super_admin</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => void handleToggleActive(member)}
                              className={`rounded-full px-3 py-1 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                                member.is_active
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {member.is_active ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {formatDateIndian(member.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setRemoveTarget(member)}
                              title={isSelf ? "Cannot delete yourself" : "Remove staff"}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="Search by UID or shop name (blank shows all revoked)..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm min-h-[42px]"
              />
            </div>
            <p className="text-xs text-slate-500">
              Showing {shopQuery.trim() ? "search matches" : "currently revoked certificates"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {revocationLoading ? (
              <div className="p-6 h-32 animate-pulse bg-slate-50" />
            ) : revocationShops.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                {shopQuery.trim()
                  ? "No shops matched your query."
                  : "No certificates are currently revoked."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Revocation Reason</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {revocationShops.map((shop) => (
                      <tr key={shop.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-teal-800">
                          <Link href={`/dashboard/shops/${shop.id}`} className="hover:underline">
                            {shop.uid}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{shop.shop_name}</p>
                          <p className="text-xs text-slate-600">{shop.ward}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={shop.computed_status}
                            label={shop.computed_status.toUpperCase()}
                          />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 max-w-xs">
                          {shop.revoked_reason || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {shop.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(shop)}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
                            >
                              <ShieldBan className="h-3.5 w-3.5" />
                              Revoke
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setReinstateTarget(shop)}
                              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reinstate
                            </button>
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

      {/* Tab 3: Read-only Immutable Audit Log */}
      {tab === "audit" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs grid gap-3 sm:grid-cols-4">
            <div>
              <label
                htmlFor="audit-action"
                className="block text-xs font-semibold text-slate-600 mb-1"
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
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm min-h-[40px]"
              >
                <option value="">All Actions</option>
                <option value="create">create</option>
                <option value="update">update</option>
                <option value="revoke">revoke</option>
                <option value="reinstate">reinstate</option>
                <option value="export">export</option>
                <option value="staff_change">staff_change</option>
                <option value="login_denied">login_denied</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="audit-actor"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Actor Email
              </label>
              <input
                id="audit-actor"
                type="text"
                value={auditActor}
                onChange={(e) => {
                  setAuditActor(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Filter by email..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
            <div>
              <label
                htmlFor="audit-from"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                From Date
              </label>
              <input
                id="audit-from"
                type="date"
                value={auditFrom}
                onChange={(e) => {
                  setAuditFrom(e.target.value);
                  setAuditPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
            <div>
              <label htmlFor="audit-to" className="block text-xs font-semibold text-slate-600 mb-1">
                To Date
              </label>
              <input
                id="audit-to"
                type="date"
                value={auditTo}
                onChange={(e) => {
                  setAuditTo(e.target.value);
                  setAuditPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {auditLoading ? (
              <div className="p-6 h-40 animate-pulse bg-slate-50" />
            ) : auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                No audit log entries match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Timestamp (UTC)</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Entity / ID</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {auditLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50 align-top">
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-600">
                          {new Date(entry.created_at).toISOString().replace("T", " ").slice(0, 19)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              entry.action === "login_denied" || entry.action === "revoke"
                                ? "bg-red-100 text-red-900"
                                : entry.action === "export"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                          {entry.entity}
                          {entry.entity_id ? ` / ${entry.entity_id}` : ""}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">{entry.actor_email}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md break-all">
                          {JSON.stringify(entry.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between text-xs text-slate-600">
              <span>{auditTotal} total audit event(s) (insert-only)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  disabled={auditPage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span>
                  Page {auditPage} / {auditTotalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                  disabled={auditPage >= auditTotalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Scan Analytics & Anomalies */}
      {tab === "analytics" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="threshold-total"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Total Scan Threshold
              </label>
              <input
                id="threshold-total"
                type="number"
                min={1}
                value={totalThreshold}
                onChange={(e) => setTotalThreshold(Math.max(1, Number(e.target.value) || 1))}
                className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
            <div>
              <label
                htmlFor="threshold-24h"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                24-Hour Spike Threshold
              </label>
              <input
                id="threshold-24h"
                type="number"
                min={1}
                value={spike24hThreshold}
                onChange={(e) => setSpike24hThreshold(Math.max(1, Number(e.target.value) || 1))}
                className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadAnomalies()}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer min-h-[40px]"
            >
              Refresh Analysis
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {anomaliesLoading ? (
              <div className="p-6 h-32 animate-pulse bg-slate-50" />
            ) : anomalies.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                No certificates currently exceed {totalThreshold} total scans or {spike24hThreshold}{" "}
                scans in the last 24 hours.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3">Flag</th>
                      <th className="px-4 py-3">UID</th>
                      <th className="px-4 py-3">Shop</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Scans (24h)</th>
                      <th className="px-4 py-3 text-right">Total Scans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {anomalies.map((row) => (
                      <tr key={row.id} className="bg-amber-50/40 hover:bg-amber-50">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-bold">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {row.scans_last_24h >= spike24hThreshold ? "24h Spike" : "High Total"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-teal-800">
                          <Link href={`/dashboard/shops/${row.id}`} className="hover:underline">
                            {row.uid}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{row.shop_name}</p>
                          <p className="text-xs text-slate-600">{row.ward}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={row.computed_status}
                            label={row.computed_status.toUpperCase()}
                          />
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-amber-900">
                          {row.scans_last_24h}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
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

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget?.email ?? ""}?`}
        description="Removing this staff member from the allowlist immediately blocks their dashboard access."
        confirmLabel="Remove Staff"
        variant="danger"
        loading={staffBusy}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemoveStaff}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={`Revoke ${revokeTarget?.uid ?? ""}?`}
        description={`Revoking "${revokeTarget?.shop_name ?? ""}" immediately marks it REVOKED on public QR verification.`}
        confirmLabel="Confirm Revocation"
        variant="danger"
        requireReason
        reasonLabel="Revocation Reason"
        loading={statusBusy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />

      <ConfirmDialog
        open={Boolean(reinstateTarget)}
        title={`Reinstate ${reinstateTarget?.uid ?? ""}?`}
        description={`Reinstating "${reinstateTarget?.shop_name ?? ""}" restores its clearance status based on valid-until date.`}
        confirmLabel="Confirm Reinstate"
        variant="primary"
        loading={statusBusy}
        onCancel={() => setReinstateTarget(null)}
        onConfirm={handleConfirmReinstate}
      />
    </div>
  );
}
