"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useUser, useClerk, useAuth as useClerkAuth } from "@clerk/nextjs";
import type { UserProfile } from "@/types";
import { API_URL } from "@/lib/supabase";
import { syncClerkUser } from "@/lib/api";

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (token: string, user: UserProfile, provider?: "password" | "clerk") => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user: clerkUser, isLoaded: clerkLoaded, isSignedIn: clerkSignedIn } = useUser();
  const { getToken } = useClerkAuth();
  const clerk = useClerk();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const syncingClerkRef = useRef(false);

  const login = useCallback((newToken: string, newUser: UserProfile, provider: "password" | "clerk" = "password") => {
    localStorage.setItem("auth_token", newToken);
    localStorage.setItem("auth_provider", provider);
    localStorage.setItem("user_email", newUser.email);
    localStorage.setItem("user_role", newUser.role);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(async () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_provider");
    localStorage.removeItem("user_email");
    localStorage.removeItem("user_role");
    localStorage.removeItem("user_name");
    setToken(null);
    setUser(null);
    try {
      if (clerkSignedIn) {
        await clerk.signOut();
      }
    } catch {
      // ignore
    }
    router.replace("/login");
  }, [clerk, clerkSignedIn, router]);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem("auth_token");
    if (!storedToken) {
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/v1/me`, {
        headers: { Authorization: `Bearer ${storedToken}` },
      });
      if (!res.ok) throw new Error("Session expired");
      const data = await res.json();
      setToken(storedToken);
      setUser(data.user);
    } catch {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_provider");
      localStorage.removeItem("user_email");
      localStorage.removeItem("user_role");
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sync Clerk user or preserve password-authenticated Admin/Patient session
  useEffect(() => {
    if (!clerkLoaded) return;
    let cancelled = false;

    const reconcileSession = async () => {
      await Promise.resolve();
      if (cancelled) return;

      const storedToken = localStorage.getItem("auth_token");
      const authProvider = localStorage.getItem("auth_provider");

      if (!clerkSignedIn || !clerkUser) {
        // Keep password-based sessions (e.g. Administrator password login) across reloads
        if (storedToken && authProvider !== "clerk") {
          await refreshUser();
          return;
        }
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_provider");
        localStorage.removeItem("user_email");
        localStorage.removeItem("user_role");
        localStorage.removeItem("user_name");
        setToken(null);
        setUser(null);
        setIsLoading(false);
        return;
      }

      const email = clerkUser.primaryEmailAddress?.emailAddress;
      const storedEmail = localStorage.getItem("user_email");

      if (email && (!storedToken || storedEmail !== email) && !syncingClerkRef.current) {
        syncingClerkRef.current = true;
        setIsLoading(true);
        try {
          const clerkToken = (await getToken()) ?? undefined;
          const res = await syncClerkUser(
            clerkUser.id,
            email,
            clerkUser.fullName || undefined,
            clerkToken
          );
          if (cancelled) return;
          login(res.access_token, res.user, "clerk");
          if (typeof window !== "undefined") {
            const path = window.location.pathname;
            const searchParams = new URLSearchParams(window.location.search);
            const nextParam = searchParams.get("next");

            if (res.user.role === "admin") {
              if (path === "/login" || path === "/signup" || path === "/") {
                window.location.href = nextParam || "/admin";
              }
            } else if (path === "/login" || path === "/signup") {
              window.location.href = nextParam || "/dashboard";
            }
          }
        } catch (err) {
          console.error("Clerk sync failed:", err);
        } finally {
          syncingClerkRef.current = false;
          if (!cancelled) {
            setIsLoading(false);
          }
        }
      } else if (storedToken) {
        await refreshUser();
      } else {
        setIsLoading(false);
      }
    };

    void reconcileSession();
    return () => {
      cancelled = true;
    };
  }, [clerkLoaded, clerkSignedIn, clerkUser, getToken, login, refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        isAdmin: user?.role === "admin",
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
