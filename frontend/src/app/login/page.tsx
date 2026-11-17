"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Mail,
  Lock,
  KeyRound,
  ArrowRight,
  Shield,
  User,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/providers/AuthProvider";
import { loginUser, sendVerificationCode, verifyCode } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams.get("expired") === "1";
  const defaultRole = searchParams.get("role") === "admin" ? "admin" : "patient";
  const { login } = useAuth();

  // Portal switch: patient vs clinical administrator
  const [portalRole, setPortalRole] = useState<"patient" | "admin">(defaultRole);
  const [authMode, setAuthMode] = useState<"password" | "otp">("password");

  // Credentials
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // OTP Login State
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  // Status & Error
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await loginUser(email, password);
      login(res.access_token, res.user);

      if (res.user.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await sendVerificationCode(otpEmail);
      setOtpSent(true);
      if (res.demo_code) {
        setDevCode(res.demo_code);
        setOtpCode(res.demo_code);
      }
    } catch (err: any) {
      setError(err.message || "Failed to send verification code");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await verifyCode(otpEmail, otpCode);
      login(res.access_token, res.user);

      if (res.user.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err.message || "Invalid verification code");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4 sm:p-6 lg:p-8">
      {/* Brand Header */}
      <Link href="/" className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-md shadow-blue-500/20">
          <Activity className="h-6 w-6 text-white" />
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-bold tracking-tight text-slate-900">LabReport AI</span>
          <span className="text-xs text-slate-500">Clinical Diagnostic SaaS</span>
        </div>
      </Link>

      <Card className="w-full max-w-md border-slate-200 bg-white shadow-xl shadow-slate-200/60 rounded-2xl overflow-hidden">
        {/* ── Top Portal Switcher (Patient vs Clinical Administrator) ──── */}
        <div className="p-3 bg-slate-50/80 border-b border-slate-100">
          <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setPortalRole("patient");
                setError(null);
                setEmail("");
                setPassword("");
              }}
              className={`py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                portalRole === "patient"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <User className="h-3.5 w-3.5 text-blue-600" />
              <span>Patient Login</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPortalRole("admin");
                setError(null);
                setEmail("admin@labreport.ai");
                setPassword("");
              }}
              className={`py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                portalRole === "admin"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-amber-600" />
              <span>Administrator</span>
            </button>
          </div>
        </div>

        {/* ── Card Header ────────────────────────────────────────────── */}
        <CardHeader className="text-center pb-2 pt-5">
          {portalRole === "admin" ? (
            <>
              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-300 px-3 py-1 text-[11px] font-bold text-amber-800">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                <span>Authorized Administrative Access Only</span>
              </div>
              <CardTitle className="text-xl font-extrabold text-slate-900">
                Administrator Portal
              </CardTitle>
              <CardDescription className="text-slate-500 text-xs">
                Restricted to authorized system administration, audits & telemetry
              </CardDescription>
            </>
          ) : (
            <>
              <CardTitle className="text-2xl font-bold text-slate-900">Welcome Back</CardTitle>
              <CardDescription className="text-slate-500 text-sm">
                Sign in to access your personal decoded laboratory reports
              </CardDescription>
            </>
          )}
        </CardHeader>

        <CardContent className="p-6">
          {isExpired && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ═════════ 1. ADMINISTRATOR PORTAL LOGIN FORM ═════════ */}
          {portalRole === "admin" ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email" className="text-xs font-semibold text-slate-700">
                  Administrator Email / ID
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@labreport.ai"
                    className="pl-9 bg-slate-50 border-slate-200 focus:bg-white text-xs font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-password" className="text-xs font-semibold text-slate-700">
                  Master Fixed Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="admin-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 bg-slate-50 border-slate-200 focus:bg-white text-xs"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-lg shadow-sm text-xs mt-2"
              >
                {isLoading ? "Authenticating Administrator..." : "Authenticate as Administrator"}
                {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>

              <div className="pt-2 text-center">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Administrator accounts are fixed and strictly protected. Public user registration cannot grant administrator privileges.
                </p>
              </div>
            </form>
          ) : (
            /* ═════════ 2. PATIENT / USER PORTAL LOGIN FORM ═════════ */
            <div>
              <Tabs
                value={authMode}
                onValueChange={(v) => {
                  setAuthMode(v as any);
                  setError(null);
                }}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2 mb-5 bg-slate-100">
                  <TabsTrigger
                    value="password"
                    className="text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900"
                  >
                    Password
                  </TabsTrigger>
                  <TabsTrigger
                    value="otp"
                    className="text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900"
                  >
                    Email OTP
                  </TabsTrigger>
                </TabsList>

                {/* Patient Password Tab */}
                <TabsContent value="password">
                  <form onSubmit={handlePasswordLogin} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="patient-email" className="text-xs font-semibold text-slate-700">
                        Patient / Caregiver Email
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="patient-email"
                          type="email"
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="pl-9 bg-slate-50 border-slate-200 focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="patient-password" className="text-xs font-semibold text-slate-700">
                        Password
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="patient-password"
                          type="password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          className="pl-9 bg-slate-50 border-slate-200 focus:bg-white"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isLoading}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg shadow-sm shadow-blue-500/20"
                    >
                      {isLoading ? "Signing in..." : "Sign In to Patient Portal"}
                      {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
                    </Button>
                  </form>
                </TabsContent>

                {/* Patient OTP Tab */}
                <TabsContent value="otp">
                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="otp-email" className="text-xs font-semibold text-slate-700">
                          Email Address
                        </Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            id="otp-email"
                            type="email"
                            placeholder="name@example.com"
                            value={otpEmail}
                            onChange={(e) => setOtpEmail(e.target.value)}
                            required
                            className="pl-9 bg-slate-50 border-slate-200 focus:bg-white"
                          />
                        </div>
                      </div>

                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg shadow-sm"
                      >
                        {isLoading ? "Sending Code..." : "Send 6-Digit Code"}
                        {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
                      </Button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                        We sent a 6-digit code to <strong>{otpEmail}</strong>.
                        {devCode && (
                          <span className="block mt-1 font-mono text-blue-700 font-bold">
                            Dev Code: {devCode} (or universal 123456)
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="otp-code" className="text-xs font-semibold text-slate-700">
                          Enter 6-Digit Verification Code
                        </Label>
                        <div className="relative">
                          <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            id="otp-code"
                            type="text"
                            placeholder="123456"
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            required
                            className="pl-9 font-mono tracking-widest text-base font-bold bg-slate-50 border-slate-200 focus:bg-white"
                          />
                        </div>
                      </div>

                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg shadow-sm"
                      >
                        {isLoading ? "Verifying..." : "Verify & Continue"}
                      </Button>

                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtpCode("");
                        }}
                        className="w-full text-center text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Use a different email
                      </button>
                    </form>
                  )}
                </TabsContent>
              </Tabs>

              <div className="mt-6 text-center text-xs text-slate-500">
                Don't have an account?{" "}
                <Link href="/signup" className="font-semibold text-blue-600 hover:underline">
                  Create patient account
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-sm text-slate-500">Loading sign in...</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
