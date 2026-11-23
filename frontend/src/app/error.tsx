"use client";

import React from "react";
import { RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const isClerkBlocked =
    error?.message?.toLowerCase().includes("clerk") ||
    error?.message?.toLowerCase().includes("failed_to_load_clerk_js");

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <section
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xl sm:p-10"
        role="alert"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
          <ShieldAlert aria-hidden="true" className="h-7 w-7" />
        </span>

        <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
          {isClerkBlocked ? "Ad Blocker or Privacy Shield Detected" : "Unable to load page"}
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          {isClerkBlocked ? (
            <>
              Your browser or an ad blocker extension (e.g. <strong>uBlock Origin</strong>, <strong>Brave Shields</strong>, or <strong>AdGuard</strong>)
              blocked the Clerk authentication script (<code className="text-amber-800 bg-amber-50 px-1 py-0.5 rounded">clerk.accounts.dev</code>).
              Please pause your ad blocker for <strong>localhost:3000</strong> and try again.
            </>
          ) : (
            error?.message || "Please try again. If the issue continues, return to your workspace and try later."
          )}
        </p>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button type="button" onClick={reset} className="text-xs bg-teal-600 hover:bg-teal-700 text-white">
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 mr-1.5" /> Try again
          </Button>
          <a
            href="/login?role=admin"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-amber-600" /> Admin Password Login
          </a>
        </div>
      </section>
    </main>
  );
}
