import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { User } from "@supabase/supabase-js";

export function useAuth() {
  const login = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    if (error) {
      if (error.code === "invalid_credentials" || error.message.toLowerCase().includes("invalid login credentials") || error.message.toLowerCase().includes("invalid credentials")) {
        throw new Error("Email or password is incorrect.");
      }
      if (error.code === "email_not_confirmed") {
        throw new Error("Verify your email address before signing in.");
      }
      throw new Error("We could not sign you in. Please try again.");
    }
    return data;
  }, []);



  const requestPasswordReset = useCallback(async (email: string) => {
    const { data, error } = await supabase.functions.invoke('password-reset', {
      body: { email },
    });
    if (error) throw new Error(error.message);
    if (!data || (data as any).success !== true) {
      throw new Error((data as any)?.error || 'Unable to send password reset email');
    }
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return { login, requestPasswordReset, logout };
}

export function useSession() {
  const [session, setSession] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session?.user ?? null);
      setIsLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session?.user ?? null);
    });
    return () => listener?.subscription.unsubscribe();
  }, []);

  return { user: session, isAuthenticated: !!session, isLoading };
}

export { supabase };
