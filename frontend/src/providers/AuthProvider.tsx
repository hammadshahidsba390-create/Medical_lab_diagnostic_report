"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useUser, useClerk } from "@clerk/nextjs";
import type { UserProfile, UserRole } from "@/types";
import { API_URL } from "@/lib/supabase";
import { syncClerkUser } from "@/lib/api";

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { user: clerkUser, isLoaded: clerkLoaded, isSignedIn: clerkSignedIn } = useUser();
  const clerk = useClerk();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const syncingClerkRef = useRef(false);

  const login = useCallback((newToken: string, newUser: UserProfile) => {
    localStorage.setItem("auth_token", newToken);
    localStorage.setItem("user_email", newUser.email);
    localStorage.setItem("user_role", newUser.role);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(async () => {
    localStorage.removeItem("auth_token");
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
    window.location.href = "/login";
  }, [clerk, clerkSignedIn]);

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
      localStorage.removeItem("user_email");
      localStorage.removeItem("user_role");
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sync Clerk user with backend API
  useEffect(() => {
    if (!clerkLoaded) return;

    if (!clerkSignedIn || !clerkUser) {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user_email");
      localStorage.removeItem("user_role");
      localStorage.removeItem("user_name");
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    const email = clerkUser.primaryEmailAddress?.emailAddress;
    const storedToken = localStorage.getItem("auth_token");
    const storedEmail = localStorage.getItem("user_email");

    if (email && (!storedToken || storedEmail !== email) && !syncingClerkRef.current) {
      syncingClerkRef.current = true;
      setIsLoading(true);
      syncClerkUser(clerkUser.id, email, clerkUser.fullName || undefined)
        .then((res) => {
          login(res.access_token, res.user);
          if (typeof window !== "undefined") {
            const path = window.location.pathname;
            const searchParams = new URLSearchParams(window.location.search);
            const nextParam = searchParams.get("next");

            if (res.user.role === "admin") {
              if (path === "/login" || path === "/signup" || path === "/") {
                window.location.href = nextParam || "/admin";
              }
            } else {
              if (path === "/login" || path === "/signup") {
                window.location.href = nextParam || "/dashboard";
              }
            }
          }
        })
        .catch((err) => {
          console.error("Clerk sync failed:", err);
        })
        .finally(() => {
          syncingClerkRef.current = false;
          setIsLoading(false);
        });
    } else if (storedToken) {
      refreshUser();
    } else {
      setIsLoading(false);
    }
  }, [clerkLoaded, clerkSignedIn, clerkUser, login, refreshUser]);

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
