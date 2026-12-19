import { redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { SHOP_LIST_COLUMNS } from "@/lib/supabase/queries";
import { ShopsDashboardClient } from "@/components/dashboard/ShopsDashboardClient";
import type { ShopListItem } from "@/types/database";

const PAGE_SIZE = 20;

export default async function DashboardPage() {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  const supabase = await createClient();
  const [wardsRpc, { data: shopRows, count: shopCount }] = await Promise.all([
    supabase.rpc("get_distinct_wards"),
    supabase
      .from("shops_with_status")
      .select(SHOP_LIST_COLUMNS, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1),
  ]);

  let initialWards: string[] = [];
  if (!wardsRpc.error && Array.isArray(wardsRpc.data)) {
    initialWards = wardsRpc.data
      .map((r: { ward?: string }) => r.ward)
      .filter((w): w is string => Boolean(w));
  } else {
    // Graceful fallback before supabase_optimizations.sql is executed
    const { data: wardRows } = await supabase
      .from("shops")
      .select("ward")
      .order("ward", { ascending: true })
      .limit(500);
    initialWards = Array.from(
      new Set((wardRows ?? []).map((r) => r.ward).filter((w): w is string => Boolean(w)))
    ).sort((a, b) => a.localeCompare(b));
  }

  return (
    <ShopsDashboardClient
      staffRole={auth.staff.role}
      initialWards={initialWards}
      initialShops={(shopRows ?? []) as ShopListItem[]}
      initialTotalCount={shopCount ?? 0}
    />
  );
}
