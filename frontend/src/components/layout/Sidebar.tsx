"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  Heart,
  LayoutDashboard,
  Layers,
  Microscope,
  ShieldCheck,
  Upload,
  UserRound,
  X,
  Zap,
  Droplets,
  HeartPulse,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { useAuth } from "@/providers/AuthProvider";
import { getReportCategories } from "@/lib/api";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/upload", label: "Upload a report", icon: Upload },
  { href: "/history", label: "Report history", icon: FileText },
];

const defaultPanels = [
  { href: "/upload?type=blood", label: "Blood reports", icon: Droplets },
  { href: "/upload?type=urine", label: "Urine reports", icon: FlaskConical },
  { href: "/upload?type=metabolic", label: "Metabolic panel", icon: Activity },
  { href: "/upload?type=lipid", label: "Lipid profile", icon: Heart },
  { href: "/upload?type=liver", label: "Liver function", icon: Layers },
  { href: "/upload?type=thyroid", label: "Thyroid panel", icon: Zap },
  { href: "/upload?type=cardiac", label: "Cardiac panel", icon: HeartPulse },
  { href: "/upload?type=coagulation", label: "Coagulation panel", icon: Activity },
  { href: "/upload?type=kidney", label: "Kidney panel", icon: Microscope },
  { href: "/upload?type=electrolytes", label: "Electrolytes", icon: Activity },
];

const ICON_MAP: Record<string, typeof Activity> = {
  Droplets,
  FlaskConical,
  Activity,
  Heart,
  Layers,
  Zap,
  Microscope,
  HeartPulse,
};

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  collapsed = false,
  onToggle,
  mobileOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const { isAdmin } = useAuth();
  const sidebarRef = useRef<HTMLElement>(null);
  const [panels, setPanels] = useState(defaultPanels);

  useEffect(() => {
    let isMounted = true;
    getReportCategories()
      .then((data) => {
        if (!isMounted || !data.categories?.length) return;
        const dynamicList = data.categories.map((c) => {
          const IconComp = ICON_MAP[c.icon] || Activity;
          return {
            href: `/upload?type=${c.id}`,
            label: c.label,
            icon: IconComp,
          };
        });
        setPanels(dynamicList);
      })
      .catch(() => {
        // Fallback to defaultPanels
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const sidebar = sidebarRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => Array.from(
      sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || []
    );
    getFocusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [mobileOpen, onClose]);

  const linkClass = (active: boolean) =>
    cn(
      "group flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
      collapsed && "md:justify-center md:px-0",
      active
        ? "bg-primary-50 text-primary-800"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
    );

  const closeAfterNavigation = () => onClose?.();

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-navy-950/40 backdrop-blur-[2px] transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          tabIndex={mobileOpen ? 0 : -1}
          className="absolute inset-0 h-full w-full cursor-default"
        />
      </div>

      <aside
        id="app-sidebar"
        ref={sidebarRef}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen || undefined}
        aria-label="Application navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[284px] flex-col border-r border-slate-200 bg-white shadow-xl transition-all duration-300 md:shadow-none",
          mobileOpen ? "visible translate-x-0" : "invisible -translate-x-full md:visible md:translate-x-0",
          collapsed && "md:w-[76px]",
          !collapsed && "md:w-[260px]"
        )}
      >
        <div className="flex h-[76px] shrink-0 items-center gap-2 border-b border-slate-200 px-5">
          {collapsed ? (
            <>
              <Link href="/dashboard" aria-label="MedReport Interpreter overview" className="hidden md:inline-flex">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
                  <Activity aria-hidden="true" className="h-5 w-5" />
                </span>
              </Link>
              <span className="md:hidden"><Brand compact /></span>
            </>
          ) : (
            <Brand compact />
          )}
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 md:hidden"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Workspace">
          {navigation.map((item) => {
            const active = pathname === item.href || (item.href === "/history" && pathname === "/history");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                onClick={closeAfterNavigation}
                className={linkClass(active)}
              >
                <item.icon aria-hidden="true" className={cn("h-[18px] w-[18px] shrink-0", active ? "text-primary-700" : "text-slate-500")} />
                <span className={cn("truncate", collapsed && "md:hidden")}>{item.label}</span>
              </Link>
            );
          })}

          <p className={cn("px-3 pb-1 pt-6 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400", collapsed && "md:hidden")}>
            Report categories
          </p>
          {panels.map((item) => {
            const active = false;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={closeAfterNavigation}
                aria-current={active ? "page" : undefined}
                className={cn(linkClass(active), "min-h-9 text-[13px]")}
              >
                <item.icon aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
                <span className={cn("truncate", collapsed && "md:hidden")}>{item.label}</span>
              </Link>
            );
          })}

          {isAdmin && (
            <>
              <p className={cn("px-3 pb-1 pt-6 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400", collapsed && "md:hidden")}>
                Administration
              </p>
              <Link
                href="/admin"
                aria-current={pathname === "/admin" ? "page" : undefined}
                title={collapsed ? "Admin dashboard" : undefined}
                onClick={closeAfterNavigation}
                className={linkClass(pathname === "/admin")}
              >
                <ShieldCheck aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                <span className={cn(collapsed && "md:hidden")}>Admin dashboard</span>
              </Link>
            </>
          )}

          <p className={cn("px-3 pb-1 pt-6 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400", collapsed && "md:hidden")}>
            Account
          </p>
          <Link
            href="/profile"
            aria-current={pathname === "/profile" ? "page" : undefined}
            title={collapsed ? "Profile and settings" : undefined}
            onClick={closeAfterNavigation}
            className={linkClass(pathname === "/profile")}
          >
            <UserRound aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            <span className={cn(collapsed && "md:hidden")}>Profile &amp; settings</span>
          </Link>
        </nav>

        <div className={cn("shrink-0 border-t border-slate-200 p-4", collapsed && "md:hidden")}>
          <div className="rounded-2xl bg-primary-50 p-4">
            <p className="text-sm font-semibold text-primary-900">Review at your pace</p>
            <p className="mt-1 text-xs leading-5 text-primary-800/80">You can check extracted values before you confirm them.</p>
          </div>
        </div>

        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggle}
          className="absolute -right-3 top-[88px] hidden h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-primary-700 md:flex"
        >
          {collapsed ? <ChevronRight aria-hidden="true" className="h-4 w-4" /> : <ChevronLeft aria-hidden="true" className="h-4 w-4" />}
        </button>
      </aside>
    </>
  );
}
