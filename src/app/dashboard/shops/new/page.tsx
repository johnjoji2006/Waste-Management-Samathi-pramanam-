import { redirect } from "next/navigation";
import { getStaffSessionState } from "@/lib/supabase/auth";
import { CreateShopForm } from "@/components/dashboard/CreateShopForm";

export default async function NewShopPage() {
  const auth = await getStaffSessionState();
  if (auth.status !== "authorized") {
    redirect(auth.status === "denied" ? "/login?error=denied" : "/login");
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1a3b8b]">Register New Shop</h1>
        <p className="text-sm text-slate-600 mt-1">
          Issue a new anti-counterfeit clearance certificate and generate a Reference ID.
        </p>
      </div>
      <CreateShopForm staffRole={auth.staff.role} />
    </div>
  );
}
