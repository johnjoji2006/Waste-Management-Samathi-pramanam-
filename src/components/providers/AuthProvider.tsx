"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { invalidateCache } from "@/lib/cache/client-cache";
import type { StaffMember } from "@/types/database";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  initialized: boolean;
  signOut: (redirectTo?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const StaffContext = createContext<StaffMember | null>(null);

function getSafeBrowserSupabase() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }
  try {
    return createClient();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState<boolean>(() => !getSafeBrowserSupabase());

  useEffect(() => {
    const supabase = getSafeBrowserSupabase();
    if (!supabase) {
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setInitialized(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setInitialized(true);

      if (event === "SIGNED_OUT") {
        invalidateCache();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(
    async (redirectTo = "/login") => {
      const supabase = getSafeBrowserSupabase();
      invalidateCache();
      if (supabase) {
        await supabase.auth.signOut();
      }
      setSession(null);
      router.replace(redirectTo);
      router.refresh();
    },
    [router]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      initialized,
      signOut,
    }),
    [session, initialized, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function StaffProvider({
  staff,
  children,
}: {
  staff: StaffMember;
  children: ReactNode;
}) {
  return <StaffContext.Provider value={staff}>{children}</StaffContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function useStaff(): StaffMember | null {
  return useContext(StaffContext);
}
