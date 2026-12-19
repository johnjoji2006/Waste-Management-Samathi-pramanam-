"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LogIn, Loader2 } from "lucide-react";

interface GoogleSignInButtonProps {
  label: string;
  nextPath?: string;
  forceSignOutOnMount?: boolean;
}

export function GoogleSignInButton({
  label,
  nextPath = "/dashboard",
  forceSignOutOnMount = false,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    router.prefetch(nextPath);
  }, [router, nextPath]);

  useEffect(() => {
    if (!forceSignOutOnMount) return;
    try {
      const supabase = createClient();
      void supabase.auth.signOut();
    } catch {
      // Ignore if env vars are not yet configured locally
    }
  }, [forceSignOutOnMount]);

  async function handleGoogleLogin() {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (authError) {
        setError(authError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start Google sign-in.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="w-full h-11 flex items-center justify-center gap-2.5 rounded-xl bg-[#1a3b8b] px-4 text-sm font-semibold text-white hover:bg-[#112966] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a3b8b] disabled:opacity-70 transition-colors duration-150 cursor-pointer"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
        ) : (
          <LogIn className="h-4 w-4" strokeWidth={1.75} />
        )}
        <span>{loading ? "Connecting to Google..." : label}</span>
      </button>

      {error && (
        <p
          role="alert"
          className="text-sm text-red-900 bg-red-50 border border-red-300 rounded-xl p-3"
        >
          {error}
        </p>
      )}
    </div>
  );
}
