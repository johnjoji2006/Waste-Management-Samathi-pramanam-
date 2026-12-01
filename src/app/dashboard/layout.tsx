import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ShieldCheck, Store, PlusCircle, ShieldAlert } from "lucide-react";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { SignOutButton } from "@/components/dashboard/SignOutButton";

export const metadata: Metadata = {
  title: `Dashboard | ${SAMATHI_CONFIG.appName}`,
  robots: { index: false, follow: false },
};

async function DashboardShell({ children }: { children: ReactNode }) {
  const auth = await getStaffSessionState();

  if (auth.status === "unauthenticated") {
    redirect("/login");
  }
  if (auth.status === "denied") {
    redirect("/login?error=denied");
  }

  const { staff } = auth;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-5 flex-wrap">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold text-slate-900">
                  {SAMATHI_CONFIG.appName}
                </span>
                <span className="block text-[11px] text-slate-600">
                  {SAMATHI_CONFIG.organizationShortName} Staff
                </span>
              </div>
            </Link>

            <nav aria-label="Dashboard navigation" className="flex items-center gap-1.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-teal-800"
              >
                <Store className="h-4 w-4" />
                <span>Shops</span>
              </Link>
              <Link
                href="/dashboard/shops/new"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-teal-800"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Register Shop</span>
              </Link>
              {staff.role === "super_admin" && (
                <Link
                  href="/dashboard/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-semibold text-slate-900">{staff.full_name}</p>
              <p className="text-[11px] text-slate-500">
                {staff.role === "super_admin" ? "Super Admin" : "Creator"} • {staff.email}
              </p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 p-6">
          <div className="mx-auto max-w-7xl h-14 rounded-xl bg-white border border-slate-200 animate-pulse mb-6" />
          <div className="mx-auto max-w-7xl h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
