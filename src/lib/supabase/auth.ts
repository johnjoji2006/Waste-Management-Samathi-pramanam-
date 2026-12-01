import { createClient } from "./server";
import type { StaffMember } from "@/types/database";

export type AuthCheckState =
  | { status: "unauthenticated" }
  | { status: "denied"; email: string }
  | { status: "authorized"; staff: StaffMember };

export async function getStaffSessionState(): Promise<AuthCheckState> {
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
}
