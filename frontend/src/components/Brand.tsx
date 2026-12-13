import Link from "next/link";

interface BrandProps {
  tone?: "light" | "dark";
  compact?: boolean;
  size?: "sm" | "md" | "lg";
}

export function LogoIcon({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="medreport-brand-grad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="medreport-sparkle-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <filter id="medreport-glow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0D9488" floodOpacity="0.3" />
        </filter>
      </defs>

      {/* Rounded Squircle Emblem */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        fill="url(#medreport-brand-grad)"
        stroke="rgba(255, 255, 255, 0.28)"
        strokeWidth="1.2"
        filter="url(#medreport-glow)"
      />

      {/* Diagnostic Lab Test Grid Accent */}
      <path
        d="M8 20.5H32 M20 8.5V32.5"
        stroke="rgba(255, 255, 255, 0.15)"
        strokeWidth="0.8"
        strokeDasharray="2 2"
      />

      {/* Medical Cross Silhouette */}
      <path
        d="M17 11C17 9.89543 17.8954 9 19 9H21C22.1046 9 23 9.89543 23 11V16H28C29.1046 16 30 16.8954 30 18V22C30 23.1046 29.1046 24 28 24H23V29C23 30.1046 22.1046 31 21 31H19C17.8954 31 17 30.1046 17 29V24H12C10.8954 24 10 23.1046 10 22V18C10 16.8954 10.8954 16 12 16H17V11Z"
        fill="rgba(255, 255, 255, 0.16)"
      />

      {/* Dynamic ECG Heartbeat & Clinical Waveform */}
      <path
        d="M7 20.5H13L15 16L18 25.5L21.5 12.5L24 24L25.5 18.5L27 20.5H33"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* AI Diagnostic Intelligence Spark */}
      <path
        d="M29 6C29 7.6 30.4 9 32 9C30.4 9 29 10.4 29 12C29 10.4 27.6 9 26 9C27.6 9 29 7.6 29 6Z"
        fill="url(#medreport-sparkle-grad)"
      />
    </svg>
  );
}

export function Brand({ tone = "dark", compact = false, size = "md" }: BrandProps) {
  const isLight = tone === "light";

  const iconSizes = {
    sm: "h-8 w-8",
    md: "h-10 w-10",
    lg: "h-12 w-12",
  };

  const titleSizes = {
    sm: "text-[14px]",
    md: "text-[16px]",
    lg: "text-[18px]",
  };

  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-3 rounded-xl focus-visible:outline-none transition-transform hover:opacity-95"
    >
      <div className="shrink-0 transition-transform group-hover:scale-105 duration-200">
        <LogoIcon className={iconSizes[size]} />
      </div>

      <div className="flex flex-col leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`${titleSizes[size]} font-extrabold tracking-tight ${
              isLight ? "text-white" : "text-slate-950"
            }`}
          >
            MedReport
          </span>
          <span className="rounded-md bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 border border-teal-500/20">
            AI
          </span>
        </div>

        {!compact && (
          <span
            className={`mt-0.5 text-[11px] font-medium tracking-tight ${
              isLight ? "text-slate-300" : "text-slate-500"
            }`}
          >
            Clinical Lab Interpreter
          </span>
        )}
      </div>
    </Link>
  );
}
