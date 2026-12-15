"use client";

import Link from "next/link";
import { Menu, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { PartnerLogos } from "@/components/PartnerLogos";
import { useAuth } from "@/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TopbarProps {
  onMenuClick: () => void;
  menuOpen: boolean;
}

export function Topbar({ onMenuClick, menuOpen }: TopbarProps) {
  const { user, isAdmin, logout } = useAuth();
  const initial = user?.email?.charAt(0).toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-30 flex h-[76px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open navigation menu"
          aria-controls="app-sidebar"
          aria-expanded={menuOpen}
          onClick={onMenuClick}
          className="md:hidden"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </Button>
        <div className="hidden items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-800 sm:inline-flex">
          <ShieldCheck aria-hidden="true" className="h-4 w-4" />
          Clinical workspace
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <PartnerLogos variant="compact" className="hidden lg:inline-flex" />
        <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex">
          {isAdmin ? "Administrator" : "Patient portal"}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open account menu"
              className="flex max-w-[220px] items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-sm hover:bg-slate-50 sm:gap-3 sm:pr-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-sm font-bold text-primary-900">{initial}</span>
              <span className="hidden min-w-0 sm:block">
                <span className="block truncate text-xs font-semibold text-slate-800">{user?.email || "Account"}</span>
                <span className="mt-0.5 block text-[10px] text-slate-500">{isAdmin ? "Administrator account" : "Personal account"}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 rounded-xl">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate text-sm font-semibold text-slate-900">{user?.email}</span>
              <span className="mt-1 block text-xs text-slate-500">{isAdmin ? "Administrator" : "Patient account"}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {isAdmin && (
              <DropdownMenuItem asChild>
                <Link href="/admin" className="flex cursor-pointer items-center gap-2">
                  <ShieldCheck aria-hidden="true" className="h-4 w-4" /> Admin dashboard
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href="/profile" className="flex cursor-pointer items-center gap-2">
                <UserRound aria-hidden="true" className="h-4 w-4" /> Profile &amp; settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} className="cursor-pointer font-medium text-red-700 focus:bg-red-50 focus:text-red-800">
              <LogOut aria-hidden="true" className="mr-2 h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
