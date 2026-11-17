"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";
import {
  LayoutDashboard,
  Upload,
  User,
  Shield,
  FileText,
  Activity,
  ChevronLeft,
  ChevronRight,
  Search,
  Droplets,
  FlaskConical,
  HelpCircle,
  Sparkles,
  Command,
  Heart,
  Microscope,
  Zap,
  Layers,
  Dna,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Glossy3DSphere } from "@/components/3d/MedicalVisuals";

// ── 1. Core Navigation ────────────────────────────────────────────────────────
const MAIN_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/upload", label: "Upload Diagnostic Test", icon: Upload },
  { href: "/history", label: "All Reports History", icon: FileText },
];

// ── 2. All 8 Diagnostic Test Categories ───────────────────────────────────────
const DIAGNOSTIC_PANELS = [
  {
    href: "/history?tab=blood",
    label: "Blood Reports",
    tab: "blood",
    icon: Droplets,
    badge: "CBC",
    badgeColor: "bg-red-500/20 text-red-300",
  },
  {
    href: "/history?tab=urine",
    label: "Urine Reports",
    tab: "urine",
    icon: FlaskConical,
    badge: "Urinalysis",
    badgeColor: "bg-amber-500/20 text-amber-300",
  },
  {
    href: "/history?tab=metabolic",
    label: "Metabolic Panel",
    tab: "metabolic",
    icon: Activity,
    badge: "CMP",
    badgeColor: "bg-emerald-500/20 text-emerald-300",
  },
  {
    href: "/history?tab=lipid",
    label: "Lipid Profile",
    tab: "lipid",
    icon: Heart,
    badge: "Lipids",
    badgeColor: "bg-rose-500/20 text-rose-300",
  },
  {
    href: "/history?tab=liver",
    label: "Liver Function",
    tab: "liver",
    icon: Microscope,
    badge: "LFT",
    badgeColor: "bg-orange-500/20 text-orange-300",
  },
  {
    href: "/history?tab=thyroid",
    label: "Thyroid Panel",
    tab: "thyroid",
    icon: Zap,
    badge: "TSH",
    badgeColor: "bg-violet-500/20 text-violet-300",
  },
  {
    href: "/history?tab=kidney",
    label: "Kidney Renal Panel",
    tab: "kidney",
    icon: Layers,
    badge: "KFT",
    badgeColor: "bg-sky-500/20 text-sky-300",
  },
  {
    href: "/history?tab=electrolytes",
    label: "Electrolyte Profile",
    tab: "electrolytes",
    icon: Dna,
    badge: "Lytes",
    badgeColor: "bg-teal-500/20 text-teal-300",
  },
];

const ACCOUNT_NAV = [
  { href: "/profile", label: "Profile & Settings", icon: User },
];

const ADMIN_ITEMS = [
  { href: "/admin", label: "Admin Telemetry & Audit", icon: Shield },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export function Sidebar({ collapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const { isAdmin } = useAuth();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 flex h-screen flex-col bg-[#0d131f] text-white transition-all duration-300 border-r border-[#1a2233]",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      {/* 1. Brand Logo */}
      <div className="flex h-16 items-center gap-3 px-5 shrink-0 border-b border-[#182030]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 shadow-md shadow-blue-500/30">
          <Sparkles className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-white">LabReport AI</span>
            <span className="text-[10px] font-medium text-slate-400">Clinical Diagnostic SaaS</span>
          </div>
        )}
      </div>

      {/* 2. Search Bar in Sidebar */}
      {!collapsed && (
        <div className="px-3.5 py-2.5 shrink-0">
          <div className="relative flex items-center">
            <Search className="absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search tests..."
              className="w-full h-8 rounded-xl bg-[#161d2d] border border-slate-700/60 pl-8 pr-8 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="absolute right-2 flex items-center gap-0.5 text-[9px] text-slate-400 bg-slate-800/80 px-1 py-0.5 rounded border border-slate-700">
              <Command className="h-2.5 w-2.5" />
            </div>
          </div>
        </div>
      )}

      {/* 3. Navigation Links (Scrollable) */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1.5 sidebar-scroll">
        {/* Core Nav */}
        {MAIN_NAV.map((item) => {
          const isActive = pathname === item.href && (!item.href.includes("history") || !currentTab);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                isActive
                  ? "bg-[#1c2438] text-white shadow-xs border border-blue-500/30"
                  : "text-slate-400 hover:bg-[#151c2c] hover:text-white"
              )}
              title={collapsed ? item.label : undefined}
            >
              <div className="flex items-center gap-3">
                <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-blue-400" : "text-slate-400")} />
                {!collapsed && <span>{item.label}</span>}
              </div>
            </Link>
          );
        })}

        {/* ── Section: Diagnostic Test Categories (All 8 Types) ── */}
        <div className={cn("px-2.5 pt-4 pb-1", collapsed && "hidden")}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Diagnostic Test Panels (8)
          </span>
        </div>

        {DIAGNOSTIC_PANELS.map((item) => {
          const isActive = pathname === "/history" && currentTab === item.tab;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                isActive
                  ? "bg-[#1c2438] text-white shadow-xs border border-blue-500/30"
                  : "text-slate-400 hover:bg-[#151c2c] hover:text-white"
              )}
              title={collapsed ? item.label : undefined}
            >
              <div className="flex items-center gap-3">
                <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-blue-400" : "text-slate-400")} />
                {!collapsed && <span>{item.label}</span>}
              </div>
              {!collapsed && (
                <span className={cn("rounded-md px-1.5 py-0.5 text-[9px] font-bold", item.badgeColor)}>
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}

        {/* ── Section: Administration (Admin Only) ── */}
        {isAdmin && (
          <>
            <div className={cn("px-2.5 pt-4 pb-1", collapsed && "hidden")}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500/80">
                Administration
              </span>
            </div>
            {ADMIN_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                    isActive
                      ? "bg-[#1c2438] text-white shadow-xs border border-amber-500/30"
                      : "text-slate-400 hover:bg-[#151c2c] hover:text-white"
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon className="h-4 w-4 shrink-0 text-amber-400" />
                  {!collapsed && <span className="text-amber-200 font-bold">{item.label}</span>}
                </Link>
              );
            })}
          </>
        )}

        {/* ── Section: Account ── */}
        <div className={cn("px-2.5 pt-3 pb-1", collapsed && "hidden")}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Account
          </span>
        </div>
        {ACCOUNT_NAV.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                isActive
                  ? "bg-[#1c2438] text-white shadow-xs border border-blue-500/30"
                  : "text-slate-400 hover:bg-[#151c2c] hover:text-white"
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-blue-400" : "text-slate-400")} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* 4. Bottom 3D Help Center Widget */}
      {!collapsed && (
        <div className="p-3 shrink-0 border-t border-[#182030]">
          <div className="relative rounded-2xl bg-[#141b29] border border-slate-700/60 p-3 text-center overflow-hidden flex flex-col items-center shadow-lg">
            <div className="mb-1.5">
              <Glossy3DSphere className="w-10 h-10" />
            </div>
            <p className="text-[11px] font-bold text-white mb-1.5">Clinical Guidance</p>
            <Link href="/history" className="w-full">
              <button className="w-full rounded-xl bg-[#1c2438] hover:bg-blue-600 text-white text-[11px] font-semibold py-1.5 px-2 border border-slate-700 hover:border-blue-500 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer">
                <HelpCircle className="h-3 w-3" />
                <span>Help Center</span>
              </button>
            </Link>
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm hover:bg-slate-50 cursor-pointer"
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>
    </aside>
  );
}
