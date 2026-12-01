import { notFound, redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { EditShopForm } from "@/components/dashboard/EditShopForm";
import type { ShopWithStatus } from "@/types/database";

export default async function ShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  const { id } = await params;
  const supabase = await createClient();
  const { data: shop, error } = await supabase
    .from("shops_with_status")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !shop) {
    notFound();
  }

  return (
    <div className="max-w-4xl mx-auto">
      <EditShopForm shop={shop as ShopWithStatus} staffRole={auth.staff.role} />
    </div>
  );
}
