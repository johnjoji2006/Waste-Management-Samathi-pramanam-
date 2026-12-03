import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SamathiMark } from "@/components/public/SamathiMark";
import { getDictionary } from "@/i18n";
import { SAMATHI_CONFIG } from "@/config/samathi";

export const metadata: Metadata = {
  title: `Staff Portal Access | ${SAMATHI_CONFIG.organizationName}`,
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; reason?: string; next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const dict = getDictionary("en");
  const isDenied = params.error === "denied";
  const isOauthError = params.error === "oauth";
  const oauthReason = params.reason?.trim() || "";
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/dashboard";

  return (
    <div className="w-full max-w-md rounded-[20px] border border-[#e1e4ed] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <div className="flex items-center gap-3 mb-6">
        <SamathiMark className="h-10 w-10 shrink-0" />
        <div>
          <p className="text-xs font-medium text-[#444651]">{SAMATHI_CONFIG.organizationName}</p>
          <h1 className="font-display text-xl font-bold text-[#1a3b8b]">{dict.auth.loginTitle}</h1>
        </div>
      </div>

      <p className="text-sm text-[#444651] mb-6 leading-relaxed">{dict.auth.loginSubtitle}</p>

      {!isSupabaseConfigured && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="text-sm space-y-1">
            <p className="font-semibold">Supabase environment variables missing</p>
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
          className="mb-6 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div>
            <p className="font-semibold text-sm">{dict.auth.accessDeniedTitle}</p>
            <p className="text-sm mt-1">{dict.auth.accessDeniedMessage}</p>
          </div>
        </div>
      )}

      {isOauthError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 flex gap-3"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="text-sm space-y-1">
            <p>{dict.auth.oauthErrorMessage}</p>
            {oauthReason && <p className="text-xs font-mono text-amber-800">{oauthReason}</p>}
          </div>
        </div>
      )}

      <GoogleSignInButton
        label={dict.auth.continueWithGoogle}
        nextPath={nextPath}
        forceSignOutOnMount={isDenied}
      />

      <div className="mt-6 pt-5 border-t border-[#e1e4ed] flex items-center justify-between text-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[#1a3b8b] font-medium hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          {dict.common.backHome}
        </Link>
        <span className="text-xs text-[#64748b]">Google OAuth only</span>
      </div>
    </div>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <main className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-[20px] border border-[#e1e4ed] bg-white p-8 h-72" />
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
