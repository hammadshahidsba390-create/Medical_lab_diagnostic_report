"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { UserCheck, ShieldAlert, ArrowLeft } from "lucide-react";
import { SignUp } from "@clerk/nextjs";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { Card } from "@/components/ui/card";

function SignupContent() {
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next");
  const fallbackUrl = requestedNext || "/dashboard";

  return (
    <Card className="w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
      {/* Patient-Only Registration Banner */}
      <div className="border-b border-teal-100 bg-teal-50/70 px-6 py-3.5 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-teal-600/10 px-2.5 py-1 font-bold text-teal-800">
          <UserCheck className="h-3.5 w-3.5 text-teal-600" />
          Patient Registration Only
        </span>
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
        >
          <ArrowLeft className="h-3 w-3" />
          Back to Login
        </Link>
      </div>

      <div className="p-6 sm:p-8">
        {/* Notice explaining Admin cannot register here */}
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-950">Patient Portal Account</p>
            <p className="mt-0.5 text-amber-800/90 leading-relaxed">
              This registration is exclusively for patients. Clinical administrators and medical staff must not sign up here — please{" "}
              <Link href="/login?role=admin" className="font-bold underline text-amber-900 hover:text-amber-950">
                Sign in directly via the Administrator Portal
              </Link>.
            </p>
          </div>
        </div>

        {/* Clerk Official SignUp Component */}
        <div className="clerk-auth-container flex justify-center">
          <SignUp
            routing="hash"
            signInUrl="/login"
            fallbackRedirectUrl={fallbackUrl}
            appearance={{
              elements: {
                rootBox: "w-full",
                card: "w-full shadow-none border-0 p-0 bg-transparent",
                headerTitle: "text-slate-900 font-bold text-xl",
                headerSubtitle: "text-slate-500 text-sm",
                socialButtonsBlockButton: "border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-xl transition-all shadow-xs",
                formButtonPrimary: "bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-all",
                formFieldInput: "rounded-xl border-slate-300 focus:border-teal-500 focus:ring-teal-500 text-slate-900",
                footerActionLink: "text-teal-600 hover:text-teal-700 font-semibold",
              },
              variables: {
                colorPrimary: "#0d9488",
              },
            }}
          />
        </div>
      </div>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <AuthFrame>
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading registration...</div>}>
        <SignupContent />
      </Suspense>
    </AuthFrame>
  );
}
