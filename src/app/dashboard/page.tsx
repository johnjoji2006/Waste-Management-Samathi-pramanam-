import { redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { ShopsDashboardClient } from "@/components/dashboard/ShopsDashboardClient";
import type { ShopWithStatus } from "@/types/database";

const PAGE_SIZE = 20;

export default async function DashboardPage() {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  const supabase = await createClient();
  const [{ data: wardRows }, { data: shopRows, count: shopCount }] = await Promise.all([
    supabase.from("shops").select("ward").order("ward", { ascending: true }).limit(500),
    supabase
      .from("shops_with_status")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1),
  ]);

  const initialWards = Array.from(
    new Set((wardRows ?? []).map((r) => r.ward).filter((w): w is string => Boolean(w)))
  ).sort((a, b) => a.localeCompare(b));

  return (
    <ShopsDashboardClient
      staffRole={auth.staff.role}
      initialWards={initialWards}
      initialShops={(shopRows ?? []) as ShopWithStatus[]}
      initialTotalCount={shopCount ?? 0}
    />
  );
}
