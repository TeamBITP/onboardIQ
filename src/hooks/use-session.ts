"use client";

import { useCallback, useEffect, useState } from "react";
import type { SessionUser } from "@/types";

export interface UseAuthResult {
  user: SessionUser | null;
  authLoading: boolean;
  authBusy: boolean;
  authError: string;
  loginEmail: string;
  loginPassword: string;
  setUser: (user: SessionUser | null) => void;
  setAuthError: (error: string) => void;
  setLoginEmail: (email: string) => void;
  setLoginPassword: (password: string) => void;
  signIn: () => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<boolean>;
}

/**
 * Manages client-side authentication state against the session API routes.
 */
export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not verify your sign-in. Reload the page to try again.");
        }
        const data = (await response.json()) as { user: SessionUser | null };
        if (active) setUser(data.user);
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthError(error instanceof Error ? error.message : "Could not verify your sign-in.");
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await response.json()) as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) {
        throw new Error(data.error ?? "Sign-in failed.");
      }
      setUser(data.user);
      setLoginPassword("");
      return true;
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-in failed.");
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [loginEmail, loginPassword]);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setAuthBusy(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json()) as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error ?? "Sign-up failed.");
      setUser(data.user);
      setLoginPassword("");
      return true;
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-up failed.");
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      throw new Error("Could not sign out. Please try again.");
    }
    setUser(null);
    return true;
  }, []);

  return {
    user,
    authLoading,
    authBusy,
    authError,
    loginEmail,
    loginPassword,
    setUser,
    setAuthError,
    setLoginEmail,
    setLoginPassword,
    signIn,
    signUp,
    signOut,
  };
}
