import { CreateShopForm } from "@/components/dashboard/CreateShopForm";

export default function NewShopPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Register New Shop</h1>
        <p className="text-sm text-slate-600 mt-1">
          Issue a new anti-counterfeit clearance certificate and generate a Reference ID.
        </p>
      </div>
      <CreateShopForm />
    </div>
  );
}
