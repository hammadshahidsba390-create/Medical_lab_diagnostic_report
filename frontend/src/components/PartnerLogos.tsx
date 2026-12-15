import Image from "next/image";
import { cn } from "@/lib/utils";

interface PartnerLogosProps {
  variant?: "hero" | "footer" | "sidebar" | "compact";
  className?: string;
}

export function PartnerLogos({ variant = "hero", className }: PartnerLogosProps) {
  if (variant === "compact") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 shadow-2xs",
          className
        )}
        title="PTUT & ASTC Initiative"
      >
        <Image
          src="/logos/ptut-logo.jpg"
          alt="Punjab Tianjin University of Technology (PTUT)"
          width={24}
          height={24}
          className="h-6 w-6 rounded-full object-cover"
        />
        <span aria-hidden="true" className="h-4 w-px bg-slate-200" />
        <Image
          src="/logos/astc-logo.png"
          alt="ASTC Powered by PTUT"
          width={28}
          height={26}
          className="h-6 w-auto object-contain"
        />
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs",
          className
        )}
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
          Academic Partner Initiative
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-2 py-1.5 flex-1 justify-center">
            <Image
              src="/logos/ptut-logo.jpg"
              alt="Punjab Tianjin University of Technology (PTUT)"
              width={38}
              height={38}
              className="h-9 w-9 rounded-full object-cover"
            />
            <span className="text-[11px] font-bold text-navy-900">PTUT</span>
          </div>
          <div className="flex items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 flex-1">
            <Image
              src="/logos/astc-logo.png"
              alt="ASTC Powered by PTUT"
              width={44}
              height={40}
              className="h-9 w-auto object-contain"
            />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "footer") {
    return (
      <div className={cn("inline-flex flex-wrap items-center gap-3", className)}>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
          Affiliated with
        </span>
        <div className="inline-flex items-center gap-2.5 rounded-xl bg-white px-3 py-1.5 shadow-sm">
          <Image
            src="/logos/ptut-logo.jpg"
            alt="Punjab Tianjin University of Technology (PTUT)"
            width={34}
            height={34}
            className="h-8 w-8 rounded-full object-cover"
          />
          <div className="h-6 w-px bg-slate-200" aria-hidden="true" />
          <Image
            src="/logos/astc-logo.png"
            alt="ASTC Powered by PTUT"
            width={40}
            height={37}
            className="h-8 w-auto object-contain"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mt-8 inline-flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-card",
        className
      )}
    >
      <div className="flex items-center gap-2.5 pr-3 border-r border-slate-200">
        <Image
          src="/logos/ptut-logo.jpg"
          alt="Punjab Tianjin University of Technology (PTUT)"
          width={42}
          height={42}
          className="h-10 w-10 rounded-full object-cover"
        />
        <div className="leading-tight">
          <p className="text-xs font-bold text-navy-900">PTUT</p>
          <p className="text-[10px] font-medium text-slate-500">University Project</p>
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <Image
          src="/logos/astc-logo.png"
          alt="ASTC Powered by PTUT"
          width={46}
          height={42}
          className="h-10 w-auto object-contain"
        />
        <div className="leading-tight">
          <p className="text-xs font-bold text-navy-900">ASTC</p>
          <p className="text-[10px] font-medium text-slate-500">Powered by PTUT</p>
        </div>
      </div>
    </div>
  );
}
