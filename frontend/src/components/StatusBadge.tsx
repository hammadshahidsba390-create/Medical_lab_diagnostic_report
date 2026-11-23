import React from "react";
import { Badge } from "@/components/ui/badge";
import type { Flag, OverallStatus } from "@/types";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: Flag | OverallStatus;
  className?: string;
}

const STATUS_CONFIG: Record<string, { variant: "normal" | "low" | "high" | "critical" | "unknown" | "info" | "warning"; label: string; dot: string }> = {
  normal: { variant: "normal", label: "Within range", dot: "bg-emerald-800" },
  low: { variant: "low", label: "Below range", dot: "bg-blue-800" },
  high: { variant: "high", label: "Above range", dot: "bg-amber-800" },
  elevated: { variant: "high", label: "Above range", dot: "bg-amber-800" },
  critical: { variant: "critical", label: "Above range", dot: "bg-amber-800" },
  monitor: { variant: "warning", label: "Please check", dot: "bg-orange-800" },
  unknown: { variant: "unknown", label: "Could not compare", dot: "bg-slate-600" },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.unknown;
  return (
    <Badge role="status" aria-label={config.label} variant={config.variant} className={cn("gap-1.5 border px-2.5 py-1", className)}>
      <span className={cn("inline-block h-1.5 w-1.5 rounded-full", config.dot)} />
      {config.label}
    </Badge>
  );
}

