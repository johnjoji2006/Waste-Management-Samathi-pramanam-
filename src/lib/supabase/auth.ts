import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "./server";
import type { StaffMember } from "@/types/database";

export type AuthCheckState =
  | { status: "unauthenticated" }
  | { status: "denied"; email: string }
  | { status: "authorized"; staff: StaffMember };

/**
 * Deduplicated per server request via React cache() so layout and page components
 * do not repeat Supabase Auth + staff lookups on the same navigation.
 * Uses local session cookie email to overlap getUser() verification and staff allowlist
 * lookup into a single network round-trip.
 */
export const getStaffSessionState = cache(async (): Promise<AuthCheckState> => {
  // Always touch cookies() first so Next.js 16 Cache Components marks callers dynamic.
  await cookies();

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { status: "unauthenticated" };
  }

  const supabase = await createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const sessionEmail = session?.user?.email?.trim().toLowerCase();
  if (!sessionEmail) {
    return { status: "unauthenticated" };
  }

  // Overlap remote JWT/user verification with the RLS-protected staff lookup (1 RTT vs 2).
  const [userResult, staffResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("staff")
      .select("id, email, full_name, role, is_active, created_at")
      .eq("email", sessionEmail)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  const user = userResult.data.user;
  const verifiedEmail = user?.email?.trim().toLowerCase();

  if (userResult.error || !verifiedEmail) {
    return { status: "unauthenticated" };
  }

  // Edge case: session cookie rotated or mismatched compared to verified user email.
  if (verifiedEmail !== sessionEmail) {
    const { data: fallbackStaff, error: fallbackError } = await supabase
      .from("staff")
      .select("id, email, full_name, role, is_active, created_at")
      .eq("email", verifiedEmail)
      .eq("is_active", true)
      .maybeSingle();

    if (fallbackError || !fallbackStaff) {
      return { status: "denied", email: verifiedEmail };
    }
    return { status: "authorized", staff: fallbackStaff as StaffMember };
  }

  if (staffResult.error || !staffResult.data) {
    return { status: "denied", email: verifiedEmail };
  }

  return { status: "authorized", staff: staffResult.data as StaffMember };
});
