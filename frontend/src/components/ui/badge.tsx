import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-slate-100 text-slate-700",
        normal: "status-within",
        low: "status-below",
        high: "status-above",
        critical: "status-above",
        unknown: "status-unavailable",
        info: "border border-primary-100 bg-primary-50 text-primary-800",
        success: "bg-emerald-100 text-emerald-700",
        warning: "status-check",
        destructive: "bg-red-100 text-red-700",
        outline: "border border-slate-300 text-slate-700 bg-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

