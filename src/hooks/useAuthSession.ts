import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";

type AppRole = "admin" | "editor" | "contributor";

interface AuthSessionState {
  session: Session | null;
  role: AppRole | null;
  isLoading: boolean;
  error: string | null;
}

interface ProfileState {
  userId: string | null;
  role: AppRole | null;
  isLoading: boolean;
  error: string | null;
}

export function useAuthSession(): AuthSessionState {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileState>({
    userId: null,
    role: null,
    isLoading: false,
    error: null,
  });

  useEffect(() => {
    let active = true;
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        setSessionLoading(false);
      },
    );

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      setSession(data.session);
      setSessionError(sessionError?.message ?? null);
      setSessionLoading(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const userId = session?.user.id;

    if (!userId) {
      setProfile({
        userId: null,
        role: null,
        isLoading: false,
        error: null,
      });
      return () => {
        active = false;
      };
    }

    setProfile({ userId, role: null, isLoading: true, error: null });
    void supabase
      .from("profiles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error: profileError }) => {
        if (!active) return;
        setProfile({
          userId,
          role: data?.role ?? null,
          isLoading: false,
          error: profileError?.message ?? null,
        });
      });

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  const userId = session?.user.id ?? null;
  const profileMatchesUser = profile.userId === userId;

  return {
    session,
    role: profileMatchesUser ? profile.role : null,
    isLoading:
      sessionLoading
      || Boolean(userId && (!profileMatchesUser || profile.isLoading)),
    error: sessionError
      ?? (profileMatchesUser ? profile.error : null),
  };
}
