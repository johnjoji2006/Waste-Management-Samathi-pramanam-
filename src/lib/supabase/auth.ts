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
 */
export const getStaffSessionState = cache(async (): Promise<AuthCheckState> => {
  // Always touch cookies() first so Next.js 16 Cache Components marks callers dynamic.
  await cookies();

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { status: "unauthenticated" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.email) {
    return { status: "unauthenticated" };
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  const { data: staff, error: staffError } = await supabase
    .from("staff")
    .select("id, email, full_name, role, is_active, created_at")
    .eq("email", normalizedEmail)
    .eq("is_active", true)
    .maybeSingle();

  if (staffError || !staff) {
    return { status: "denied", email: normalizedEmail };
  }

  return { status: "authorized", staff: staff as StaffMember };
});
