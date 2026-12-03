import { cookies } from "next/headers";
import { createClient } from "./server";
import type { ShopWithStatus, StaffMember } from "@/types/database";

export type AuthCheckState =
  | { status: "unauthenticated" }
  | { status: "denied"; email: string }
  | { status: "authorized"; staff: StaffMember };

export type PortalSessionState =
  | { status: "unauthenticated" }
  | { status: "denied"; email: string }
  | { status: "staff"; staff: StaffMember }
  | { status: "shop"; email: string; shops: ShopWithStatus[] };

export async function getPortalSessionState(): Promise<PortalSessionState> {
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

  if (!staffError && staff) {
    return { status: "staff", staff: staff as StaffMember };
  }

  const { data: ownedShops, error: shopError } = await supabase
    .from("shops_with_status")
    .select("*")
    .eq("owner_email", normalizedEmail)
    .order("created_at", { ascending: false });

  if (!shopError && Array.isArray(ownedShops) && ownedShops.length > 0) {
    return {
      status: "shop",
      email: normalizedEmail,
      shops: ownedShops as ShopWithStatus[],
    };
  }

  return { status: "denied", email: normalizedEmail };
}

export async function getStaffSessionState(): Promise<AuthCheckState> {
  const portal = await getPortalSessionState();
  if (portal.status === "staff") {
    return { status: "authorized", staff: portal.staff };
  }
  if (portal.status === "shop" || portal.status === "denied") {
    return { status: "denied", email: portal.email };
  }
  return { status: "unauthenticated" };
}
