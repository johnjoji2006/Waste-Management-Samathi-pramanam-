import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Store, PlusCircle, ShieldAlert } from "lucide-react";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { SamathiMark } from "@/components/public/SamathiMark";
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
    <div className="min-h-screen flex flex-col bg-[#f7f5f0] text-[#171c1a]">
      <header className="border-b border-[#171c1a]/10 bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <SamathiMark className="h-7 w-7 text-[#0f5e4d] shrink-0" />
              <div className="leading-tight">
                <span className="block text-sm font-medium text-[#171c1a]">
                  {SAMATHI_CONFIG.appName}
                </span>
                <span className="block text-xs text-[#69726d]">
                  {SAMATHI_CONFIG.organizationShortName}
                </span>
              </div>
            </Link>

            <nav aria-label="Dashboard navigation" className="flex items-center gap-1">
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#4a524e] hover:bg-[#efece6] hover:text-[#171c1a] transition-colors"
              >
                <Store className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
                <span>Shops</span>
              </Link>
              <Link
                href="/dashboard/shops/new"
                className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#4a524e] hover:bg-[#efece6] hover:text-[#171c1a] transition-colors"
              >
                <PlusCircle className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
                <span>Register shop</span>
              </Link>
              {staff.role === "super_admin" && (
                <Link
                  href="/dashboard/admin"
                  className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#0f5e4d] hover:bg-[#efece6] transition-colors"
                >
                  <ShieldAlert className="h-4 w-4" strokeWidth={1.5} />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-medium text-[#171c1a]">{staff.full_name}</p>
              <p className="text-xs text-[#69726d]">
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
        <div className="min-h-screen bg-[#f7f5f0] p-6">
          <div className="mx-auto max-w-7xl h-16 rounded-xl bg-white border border-[#171c1a]/10 mb-6" />
          <div className="mx-auto max-w-7xl h-96 rounded-2xl bg-white border border-[#171c1a]/10" />
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
