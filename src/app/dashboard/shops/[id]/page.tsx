import { notFound, redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { SHOP_DETAIL_COLUMNS } from "@/lib/supabase/queries";
import { EditShopForm } from "@/components/dashboard/EditShopForm";
import type { ShopDetailItem } from "@/types/database";

export default async function ShopDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data: shop, error } = await supabase
    .from("shops_with_status")
    .select(SHOP_DETAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error || !shop) {
    notFound();
  }

  return (
    <div className="max-w-4xl mx-auto">
      <EditShopForm shop={shop as ShopDetailItem} staffRole={auth.staff.role} />
    </div>
  );
}
