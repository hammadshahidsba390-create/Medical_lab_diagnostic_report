import React from "react";
import { Badge } from "@/components/ui/badge";
import type { Flag, OverallStatus } from "@/types";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: Flag | OverallStatus;
  className?: string;
}

const STATUS_CONFIG: Record<string, { variant: "normal" | "low" | "high" | "critical" | "unknown" | "info"; label: string }> = {
  normal: { variant: "normal", label: "Normal" },
  low: { variant: "low", label: "Low" },
  high: { variant: "high", label: "High" },
  elevated: { variant: "high", label: "Elevated" },
  critical: { variant: "critical", label: "Critical" },
  monitor: { variant: "low", label: "Monitor" },
  unknown: { variant: "unknown", label: "Unknown" },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.unknown;
  return (
    <Badge variant={config.variant} className={cn("capitalize", className)}>
      <span
        className={cn("mr-1.5 inline-block h-1.5 w-1.5 rounded-full", {
          "bg-emerald-500": config.variant === "normal",
          "bg-amber-500": config.variant === "low",
          "bg-red-500": config.variant === "high" || config.variant === "critical",
          "bg-slate-400": config.variant === "unknown",
        })}
      />
      {config.label}
    </Badge>
  );
}

