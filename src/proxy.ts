import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { checkRateLimit } from "@/lib/rate-limit";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'";
  const connectSrc = isDev
    ? "connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co ws://localhost:* http://localhost:*"
    : "connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co";

  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    connectSrc,
    "frame-src 'self' blob: https://www.google.com https://maps.google.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip = getClientIp(request);

  // Best-effort per-isolate rate limiting on public verification & API endpoints
  if (pathname.startsWith("/verify/")) {
    const rl = checkRateLimit(`verify:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return applySecurityHeaders(
        new NextResponse("Too many verification requests. Please wait a moment and try again.", {
          status: 429,
          headers: {
            "Retry-After": String(rl.retryAfterSeconds),
            "Content-Type": "text/plain; charset=utf-8",
          },
        })
      );
    }
  } else if (pathname.startsWith("/api/")) {
    const rl = checkRateLimit(`api:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Rate limit exceeded" },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
        )
      );
    }
  }

  let response = NextResponse.next({ request });

  // Refresh Supabase SSR session cookies for protected dashboard & auth routes
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/login")) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (url && anonKey) {
      const supabase = createServerClient(url, anonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      });

      const {
        data: { session },
      } = await supabase.auth.getSession();

      // Skip redundant network auth.getUser() when the JWT has >60s left;
      // Server Components still verify the session via getStaffSessionState().
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (session && (!session.expires_at || session.expires_at - nowSeconds < 60)) {
        await supabase.auth.getUser();
      }
    }
  }

  return applySecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
