"use client";

import React from "react";
import { ShieldAlert, RefreshCw, ShieldCheck } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isClerkBlocked =
    error?.message?.toLowerCase().includes("clerk") ||
    error?.message?.toLowerCase().includes("failed_to_load_clerk_js");

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
            {isClerkBlocked ? "Ad Blocker or Privacy Shield Detected" : "Application Error"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {isClerkBlocked
              ? "Your browser or an ad blocker extension (such as uBlock Origin, Brave Shields, or AdGuard) blocked the Clerk authentication script (clerk.accounts.dev). Please pause your ad blocker for localhost:3000 to enable authentication, or log in with administrator credentials."
              : error?.message || "An unexpected error occurred while loading the application."}
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors w-full sm:w-auto cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again
            </button>
            <a
              href="/login?role=admin"
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors w-full sm:w-auto"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              Admin Password Login
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
