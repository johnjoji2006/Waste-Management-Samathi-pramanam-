import { createClient } from "./server";
import type { StaffMember } from "@/types/database";

export async function getAuthenticatedStaff(): Promise<StaffMember | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.email) {
    return null;
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  const { data: staff, error: staffError } = await supabase
    .from("staff")
    .select("id, email, full_name, role, is_active, created_at")
    .eq("email", normalizedEmail)
    .eq("is_active", true)
    .maybeSingle();

  if (staffError || !staff) {
    return null;
  }

  return staff as StaffMember;
}
