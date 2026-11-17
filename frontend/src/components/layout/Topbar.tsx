"use client";

import React from "react";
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
import { Bell, Search, User, LogOut, Shield } from "lucide-react";
import Link from "next/link";

export function Topbar() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
      {/* Left — Search */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search reports or biomarkers..."
            className="h-9 w-64 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Right — Role Badge & Profile */}
      <div className="flex items-center gap-3">
        {/* Role Badge Indicator */}
        {isAdmin ? (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-800">
            <Shield className="h-3.5 w-3.5 text-amber-600" />
            <span>Administrator</span>
          </span>
        ) : (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-700">
            <User className="h-3.5 w-3.5 text-blue-600" />
            <span>Patient Portal</span>
          </span>
        )}

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative text-slate-500 hover:text-slate-700 rounded-xl">
          <Bell className="h-4 w-4" />
        </Button>

        {/* Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200/60">
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold uppercase text-white ${
                isAdmin ? "bg-amber-600" : "bg-blue-600"
              }`}>
                {user?.email?.charAt(0) || (isAdmin ? "A" : "U")}
              </div>
              <div className="hidden text-left md:block pr-1">
                <p className="text-xs font-bold text-slate-900">{user?.email || "Account"}</p>
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {isAdmin ? "System Administrator" : "Patient Account"}
                </p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-xl">
            <DropdownMenuLabel className="text-xs">
              <span className="font-bold text-slate-900 block">{user?.email}</span>
              <span className={`text-[10px] font-semibold uppercase ${isAdmin ? "text-amber-600" : "text-blue-600"}`}>
                {isAdmin ? "Administrator Role" : "Standard Patient Role"}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {isAdmin && (
              <>
                <DropdownMenuItem asChild>
                  <Link href="/admin" className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-800">
                    <Shield className="h-3.5 w-3.5 text-amber-600" />
                    Admin Telemetry & Audits
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem asChild>
              <Link href="/profile" className="flex items-center gap-2 cursor-pointer text-xs font-medium">
                <User className="h-3.5 w-3.5 text-slate-500" />
                Profile & Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer text-xs font-bold"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
