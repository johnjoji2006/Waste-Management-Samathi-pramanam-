import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export default async function AdminPage() {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  if (auth.staff.role !== "super_admin") {
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-red-300 bg-red-50 p-6 text-red-900 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-6 w-6 text-red-700" />
          <h1 className="text-lg font-bold">Super Admin Access Required</h1>
        </div>
        <p className="text-sm text-red-800">
          Your staff role is <strong>{auth.staff.role}</strong>. Only Super Admins can manage staff
          access, revoke certificates, or view the audit log.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-red-200 px-4 py-2 text-sm font-semibold text-red-900 hover:bg-red-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const statsRpc = await supabase.rpc("get_admin_dashboard_stats");
  const statsRow = Array.isArray(statsRpc.data) ? statsRpc.data[0] : statsRpc.data;

  let initialStats = {
    totalShops: 0,
    activeShops: 0,
    expiredShops: 0,
    revokedShops: 0,
    totalScans: 0,
  };

  if (!statsRpc.error && statsRow) {
    initialStats = {
      totalShops: Number(statsRow.total_shops ?? 0),
      activeShops: Number(statsRow.active_shops ?? 0),
      expiredShops: Number(statsRow.expired_shops ?? 0),
      revokedShops: Number(statsRow.revoked_shops ?? 0),
      totalScans: Number(statsRow.total_scans ?? 0),
    };
  } else {
    // Graceful fallback before supabase_optimizations.sql is executed
    const [totalRes, activeRes, expiredRes, revokedRes, scansRes] = await Promise.all([
      supabase.from("shops_with_status").select("id", { count: "exact", head: true }),
      supabase
        .from("shops_with_status")
        .select("id", { count: "exact", head: true })
        .eq("computed_status", "active"),
      supabase
        .from("shops_with_status")
        .select("id", { count: "exact", head: true })
        .eq("computed_status", "expired"),
      supabase
        .from("shops_with_status")
        .select("id", { count: "exact", head: true })
        .eq("computed_status", "revoked"),
      supabase.from("shops").select("scan_count").gt("scan_count", 0),
    ]);

    const totalScans = (scansRes.data ?? []).reduce(
      (sum, row) => sum + (typeof row.scan_count === "number" ? row.scan_count : 0),
      0
    );

    initialStats = {
      totalShops: totalRes.count ?? 0,
      activeShops: activeRes.count ?? 0,
      expiredShops: expiredRes.count ?? 0,
      revokedShops: revokedRes.count ?? 0,
      totalScans,
    };
  }

  return (
    <AdminDashboardClient currentAdminEmail={auth.staff.email} initialStats={initialStats} />
  );
}
