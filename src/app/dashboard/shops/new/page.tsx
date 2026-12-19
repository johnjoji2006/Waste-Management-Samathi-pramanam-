import { createClient } from "@/lib/supabase/server";
import { SAMATHI_CONFIG } from "@/config/samathi";
import { CreateShopForm } from "@/components/dashboard/CreateShopForm";

export default async function NewShopPage() {
  let defaultDistrict: string = SAMATHI_CONFIG.defaultDistrict;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("letterpad_settings")
      .select("default_district")
      .eq("id", 1)
      .maybeSingle();
    if (data?.default_district) {
      defaultDistrict = data.default_district;
    }
  } catch {
    // Fallback cleanly to SAMATHI_CONFIG.defaultDistrict
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Register New Shop</h1>
        <p className="text-sm text-slate-600 mt-1">
          Issue a new anti-counterfeit clearance certificate and generate a Reference ID.
        </p>
      </div>
      <CreateShopForm defaultDistrict={defaultDistrict} />
    </div>
  );
}
