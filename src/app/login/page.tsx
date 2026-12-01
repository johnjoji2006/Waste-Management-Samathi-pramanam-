import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ShieldAlert, ShieldCheck, ArrowLeft } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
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
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/dashboard";

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {SAMATHI_CONFIG.organizationShortName}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{dict.auth.loginTitle}</h1>
        </div>
      </div>

      <p className="text-sm text-slate-600 mb-6 leading-relaxed">{dict.auth.loginSubtitle}</p>

      {isDenied && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 flex gap-3"
        >
          <ShieldAlert className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">{dict.auth.accessDeniedTitle}</p>
            <p className="text-sm text-red-800 mt-1">{dict.auth.accessDeniedMessage}</p>
          </div>
        </div>
      )}

      {isOauthError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 flex gap-3"
        >
          <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{dict.auth.oauthErrorMessage}</p>
        </div>
      )}

      <GoogleSignInButton
        label={dict.auth.continueWithGoogle}
        nextPath={nextPath}
        forceSignOutOnMount={isDenied}
      />

      <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-teal-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {dict.common.backHome}
        </Link>
        <span className="text-xs text-slate-500">Google OAuth Only</span>
      </div>
    </div>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm animate-pulse h-72" />
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
