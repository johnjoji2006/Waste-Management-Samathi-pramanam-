import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SamathiMark } from "@/components/public/SamathiMark";
import { getDictionary } from "@/i18n";
import { SAMATHI_CONFIG } from "@/config/samathi";

export const metadata: Metadata = {
  title: `Staff Login | ${SAMATHI_CONFIG.appName}`,
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const dict = getDictionary("en");
  const isDenied = params.error === "denied";
  const isOauthError = params.error === "oauth";
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/dashboard";

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#171c1a]/12 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(23,28,26,0.05)]">
      <div className="flex items-center gap-3 mb-6">
        <SamathiMark className="h-8 w-8 text-[#0f5e4d] shrink-0" />
        <div>
          <p className="text-xs text-[#69726d]">{SAMATHI_CONFIG.organizationName}</p>
          <h1 className="text-xl font-medium text-[#171c1a]">{dict.auth.loginTitle}</h1>
        </div>
      </div>

      <p className="text-sm text-[#4a524e] mb-6 leading-relaxed">{dict.auth.loginSubtitle}</p>

      {!isSupabaseConfigured && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#d97706]/30 bg-[#fffbeb] p-4 text-[#92400e] flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="text-sm space-y-1">
            <p className="font-medium">Supabase environment variables missing</p>
            <p className="text-xs leading-relaxed">
              Create <code className="font-mono">.env.local</code> from{" "}
              <code className="font-mono">.env.example</code> with{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then restart{" "}
              <code className="font-mono">npm run dev</code>.
            </p>
          </div>
        </div>
      )}

      {isDenied && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#dc2626]/25 bg-[#fef2f2] p-4 text-[#991b1b] flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <p className="font-medium text-sm">{dict.auth.accessDeniedTitle}</p>
            <p className="text-sm mt-1">{dict.auth.accessDeniedMessage}</p>
          </div>
        </div>
      )}

      {isOauthError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#d97706]/30 bg-[#fffbeb] p-4 text-[#92400e] flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <p className="text-sm">{dict.auth.oauthErrorMessage}</p>
        </div>
      )}

      <GoogleSignInButton
        label={dict.auth.continueWithGoogle}
        nextPath={nextPath}
        forceSignOutOnMount={isDenied}
      />

      <div className="mt-6 pt-5 border-t border-[#171c1a]/10 flex items-center justify-between text-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[#4a524e] hover:text-[#171c1a] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          {dict.common.backHome}
        </Link>
        <span className="text-xs text-[#69726d]">Google OAuth only</span>
      </div>
    </div>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <main className="min-h-screen bg-[#f7f5f0] flex flex-col items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-[#171c1a]/10 bg-white p-8 h-72" />
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
