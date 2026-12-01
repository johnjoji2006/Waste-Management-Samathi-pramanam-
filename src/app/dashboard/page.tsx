import { redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { ShopsDashboardClient } from "@/components/dashboard/ShopsDashboardClient";

export default async function DashboardPage() {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  const supabase = await createClient();
  const { data: wardRows } = await supabase
    .from("shops")
    .select("ward")
    .order("ward", { ascending: true })
    .limit(500);

  const initialWards = Array.from(
    new Set((wardRows ?? []).map((r) => r.ward).filter((w): w is string => Boolean(w)))
  ).sort((a, b) => a.localeCompare(b));

  return <ShopsDashboardClient staffRole={auth.staff.role} initialWards={initialWards} />;
}
