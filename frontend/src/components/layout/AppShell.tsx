"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const requestedPage = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(requestedPage)}`);
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page-bg px-4">
        <div className="w-full max-w-sm space-y-4 text-center" role="status" aria-live="polite">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
          </div>
          <p className="text-sm font-medium text-slate-600">Loading your workspace</p>
          <Skeleton className="h-2 w-3/4 mx-auto" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-page-bg">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileNavOpen}
        onClose={closeMobileNav}
      />
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[margin] duration-300 md:ml-[260px]",
          sidebarCollapsed && "md:ml-[76px]"
        )}
      >
        <Topbar onMenuClick={() => setMobileNavOpen(true)} menuOpen={mobileNavOpen} />
        <main id="main-content" className="animate-fade-up min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
