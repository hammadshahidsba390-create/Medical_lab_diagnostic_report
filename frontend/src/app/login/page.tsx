"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, User, Shield, Info, Lock, Mail, Eye, EyeOff, AlertCircle, ArrowRight } from "lucide-react";
import { SignIn } from "@clerk/nextjs";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { loginUser } from "@/lib/api";

type PortalTab = "patient" | "admin";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const toast = useToast();

  const isRoleAdmin = searchParams.get("role") === "admin";
  const requestedNext = searchParams.get("next");
  const [activeTab, setActiveTab] = useState<PortalTab>(isRoleAdmin ? "admin" : "patient");

  // Admin Direct Login State
  const [adminEmail, setAdminEmail] = useState("hafizhammadshahid@gmail.com");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedPassword = adminPassword.trim();
    if (trimmedPassword.length < 7 || trimmedPassword.length > 15) {
      setError("Administrator password must be between 7 and 15 characters.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await loginUser(adminEmail.trim(), trimmedPassword);
      login(response.access_token, response.user);
      toast.success("Welcome back, Administrator", "Signed in to protected governance workspace.");
      router.push(requestedNext || "/admin");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid administrator credentials. Please check your password.";
      setError(msg);
      toast.error("Administrator login failed", msg);
    } finally {
      setIsLoading(false);
    }
  };

  const patientFallbackUrl = requestedNext || "/dashboard";

  return (
    <Card className="w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
      {/* Portal Tab Switcher */}
      <div className="border-b border-slate-100 bg-slate-50/80 p-2.5">
        <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setActiveTab("patient");
              setError(null);
            }}
            aria-pressed={activeTab === "patient"}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
              activeTab === "patient"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <User aria-hidden="true" className="h-3.5 w-3.5 text-teal-600" />
            Patient Portal
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("admin");
              setError(null);
            }}
            aria-pressed={activeTab === "admin"}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
              activeTab === "admin"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Shield aria-hidden="true" className="h-3.5 w-3.5 text-amber-600" />
            Administrator
          </button>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        {activeTab === "admin" ? (
          <div>
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-950">Administrator Access</p>
                <p className="mt-0.5 text-amber-800/90 leading-relaxed">
                  Enter your administrator credentials below. Password must be between 7 and 15 characters.
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Direct Admin Password Login Form */}
            <form onSubmit={handleAdminPasswordLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email" className="text-xs font-semibold text-slate-700">
                  Administrator Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    required
                    className="pl-9 text-xs rounded-xl border-slate-300 focus:border-amber-500 focus:ring-amber-500"
                    placeholder="hafizhammadshahid@gmail.com"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="admin-password" className="text-xs font-semibold text-slate-700">
                    Administrator Password
                  </Label>
                  <span className="text-[10px] text-slate-400">7 to 15 characters</span>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    required
                    minLength={7}
                    maxLength={15}
                    placeholder="Enter password (7-15 chars)"
                    className="pl-9 pr-9 text-xs rounded-xl border-slate-300 focus:border-amber-500 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 rounded-xl shadow-xs transition-all text-xs"
              >
                {isLoading ? "Verifying Administrator..." : "Sign In with Password"}
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Button>
            </form>
          </div>
        ) : (
          <div>
            <div className="mb-5 rounded-xl border border-teal-100 bg-teal-50/70 p-3.5 text-xs text-teal-900 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
              <div>
                <p className="font-semibold text-teal-950">Patient Authentication</p>
                <p className="mt-0.5 text-teal-800/90 leading-relaxed">
                  Sign in with Google or your email to access your personal laboratory reports and AI interpretations.
                </p>
              </div>
            </div>

            {/* Clerk Official SignIn Component for Patients */}
            <div className="clerk-auth-container flex justify-center">
              <SignIn
                routing="hash"
                signUpUrl="/signup"
                fallbackRedirectUrl={patientFallbackUrl}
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
        )}
      </div>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <AuthFrame>
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading portal...</div>}>
        <LoginContent />
      </Suspense>
    </AuthFrame>
  );
}
