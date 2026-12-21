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
  const [wardsRpc, creatorsRpc, { data: shopRows, count: shopCount }] = await Promise.all([
    supabase.rpc("get_distinct_wards"),
    supabase.rpc("get_distinct_creators"),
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

  let initialCreators: string[] = [];
  if (!creatorsRpc.error && Array.isArray(creatorsRpc.data)) {
    initialCreators = creatorsRpc.data
      .map((r: { created_by?: string }) => r.created_by)
      .filter((c): c is string => Boolean(c));
  } else {
    const { data: creatorRows } = await supabase
      .from("shops_with_status")
      .select("created_by")
      .order("created_by", { ascending: true })
      .limit(500);
    initialCreators = Array.from(
      new Set(
        (creatorRows ?? []).map((r) => r.created_by).filter((c): c is string => Boolean(c))
      )
    ).sort((a, b) => a.localeCompare(b));
  }

  return (
    <ShopsDashboardClient
      staffRole={auth.staff.role}
      currentUserEmail={auth.staff.email}
      initialWards={initialWards}
      initialCreators={initialCreators}
      initialShops={(shopRows ?? []) as ShopListItem[]}
      initialTotalCount={shopCount ?? 0}
    />
  );
}
