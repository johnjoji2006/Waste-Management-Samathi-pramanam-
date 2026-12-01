"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="h-9 inline-flex items-center gap-2 rounded-lg border border-[#171c1a]/15 bg-white px-3 text-xs sm:text-sm font-medium text-[#4a524e] hover:bg-[#efece6] hover:text-[#171c1a] disabled:opacity-60 transition-colors cursor-pointer"
    >
      <LogOut className="h-4 w-4 text-[#69726d]" strokeWidth={1.5} />
      <span>{loading ? "Signing out" : "Sign out"}</span>
    </button>
  );
}
