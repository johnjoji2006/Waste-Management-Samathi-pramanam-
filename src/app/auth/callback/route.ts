import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

function getCanonicalOrigin(request: NextRequest): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";

  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return url.origin;
}

function redirectOauthError(origin: string, reason: string) {
  const safeReason = reason.replace(/[\r\n]+/g, " ").slice(0, 180);
  return NextResponse.redirect(
    `${origin}/login?error=oauth&reason=${encodeURIComponent(safeReason)}`
  );
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = getCanonicalOrigin(request);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDesc = searchParams.get("error_description");
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  if (oauthError) {
    console.error("OAuth callback error param:", oauthError, oauthErrorDesc);
    return redirectOauthError(origin, oauthErrorDesc || oauthError);
  }

  if (!code) {
    return redirectOauthError(origin, "Missing authorization code from Google/Supabase");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return redirectOauthError(origin, "Missing Supabase environment variables");
  }

  const cookieStore = await cookies();
  const pendingCookies: Array<{
    name: string;
    value: string;
    options: Parameters<NextResponse["cookies"]["set"]>[2];
  }> = [];

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          pendingCookies.push({ name, value, options });
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Will also be attached directly to the redirect response below
          }
        });
      },
    },
  });

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error("Supabase exchangeCodeForSession failed:", exchangeError.message);
    return redirectOauthError(origin, exchangeError.message);
  }

  // Verify email against the staff allowlist and log denied attempts in audit_log
  const { data: accessRows, error: accessError } = await supabase.rpc("check_staff_access");
  const access = Array.isArray(accessRows) ? accessRows[0] : accessRows;

  if (accessError || !access?.allowed) {
    await supabase.auth.signOut();
    const deniedResp = NextResponse.redirect(`${origin}/login?error=denied`);
    pendingCookies.forEach(({ name, value, options }) =>
      deniedResp.cookies.set(name, value, options)
    );
    return deniedResp;
  }

  const okResp = NextResponse.redirect(`${origin}${nextPath}`);
  pendingCookies.forEach(({ name, value, options }) => okResp.cookies.set(name, value, options));
  return okResp;
}
