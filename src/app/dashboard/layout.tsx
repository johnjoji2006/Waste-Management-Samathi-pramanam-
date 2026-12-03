import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Store, PlusCircle, ShieldAlert } from "lucide-react";
import { getPortalSessionState } from "@/lib/supabase/auth";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { SamathiMark } from "@/components/public/SamathiMark";
import { SignOutButton } from "@/components/dashboard/SignOutButton";

export const metadata: Metadata = {
  title: `Staff Dashboard | ${SAMATHI_CONFIG.organizationName}`,
  robots: { index: false, follow: false },
};

async function DashboardShell({ children }: { children: ReactNode }) {
  const portal = await getPortalSessionState();

  if (portal.status === "unauthenticated") {
    redirect("/login");
  }
  if (portal.status === "shop") {
    redirect("/shop");
  }
  if (portal.status === "denied") {
    redirect("/login?error=denied");
  }

  const { staff } = portal;

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1a1b21]">
      <header className="border-b border-[#e1e4ed] bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <SamathiMark className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-sm font-semibold text-[#1a3b8b]">
                  {SAMATHI_CONFIG.appName}
                </span>
                <span className="block font-mono text-[11px] text-[#444651]">
                  {SAMATHI_CONFIG.registrationNo}
                </span>
              </div>
            </Link>

            <nav aria-label="Dashboard navigation" className="flex items-center gap-1">
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#444651] hover:bg-slate-100 hover:text-[#1a3b8b] transition-colors"
              >
                <Store className="h-4 w-4" strokeWidth={1.75} />
                <span>Shops</span>
              </Link>
              <Link
                href="/dashboard/shops/new"
                className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#444651] hover:bg-slate-100 hover:text-[#1a3b8b] transition-colors"
              >
                <PlusCircle className="h-4 w-4" strokeWidth={1.75} />
                <span>Register shop</span>
              </Link>
              {staff.role === "super_admin" && (
                <Link
                  href="/dashboard/admin"
                  className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#1a3b8b] bg-[#eef2ff] hover:bg-[#dbe1ff] transition-colors"
                >
                  <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-semibold text-[#1a1b21]">{staff.full_name}</p>
              <p className="text-xs text-[#64748b]">
                {staff.role === "super_admin" ? "Super admin" : "Creator"} · {staff.email}
              </p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">{children}</main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] p-6">
          <div className="mx-auto max-w-7xl h-16 rounded-xl bg-white border border-[#e1e4ed] mb-6" />
          <div className="mx-auto max-w-7xl h-96 rounded-2xl bg-white border border-[#e1e4ed]" />
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
