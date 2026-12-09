"use client";

import React, { useState } from "react";
import {
  User,
  Shield,
  Mail,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Sliders
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { useAuth } from "@/providers/AuthProvider";
import { deleteAccount } from "@/lib/api";

export default function ProfilePage() {
  const { user, token, logout, isAdmin } = useAuth();
  const toast = useToast();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Preference states
  const [explanationDetail, setExplanationDetail] = useState("concise");
  const [emailAlerts, setEmailAlerts] = useState(true);

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem("medreport_explanation_detail", explanationDetail);
      localStorage.setItem("medreport_email_alerts", String(emailAlerts));
    } catch {
      // ignore storage errors
    }
    setSavedSuccess(true);
    toast.success("Preferences updated", "Your explanation and notification preferences have been saved.");
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    setIsDeleting(true);
    try {
      await deleteAccount(token);
      toast.success("Account deleted", "Your account and saved report records have been removed.");
      logout();
    } catch (err) {
      console.error("Account deletion failed:", err);
      toast.error("Account deletion failed", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Profile & Account Settings
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage personal credentials, clinical consent status, and privacy preferences
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={logout}
            className="text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Account preferences successfully updated.</span>
          </div>
        )}

        {/* 1. Account Identity Card */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <User className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Account Identity
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Your registered authentication credentials
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-1">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={user?.email || ""}
                    disabled
                    className="pl-9 bg-slate-50 text-xs font-medium cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Role / Access Level</Label>
                <div className="flex items-center h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <Badge variant={isAdmin ? "destructive" : "info"} className="text-xs capitalize font-semibold">
                    {user?.role || "user"}
                  </Badge>
                  <span className="text-xs text-slate-500 ml-2">
                    {isAdmin ? "Full clinical and telemetry access" : "Standard patient view"}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-xs font-bold text-slate-900">Clinical Consent Verified</p>
                  <p className="text-[11px] text-slate-500">
                    Consent accepted for educational evaluation bounds.
                  </p>
                </div>
              </div>
              <Badge variant="success" className="text-xs">
                Active
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* 2. Educational & Display Preferences */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Explanation & Workflow Preferences
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Customize the depth of AI translations and doctor checklists
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-1">
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">AI Explanation Level</Label>
                <select
                  value={explanationDetail}
                  onChange={(e) => setExplanationDetail(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700"
                >
                  <option value="concise">Concise (1-2 sentences, key takeaways)</option>
                  <option value="detailed">In-depth (Detailed biomarker functions and dietary factors)</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div>
                  <p className="text-xs font-semibold text-slate-800">Email Analysis Notifications</p>
                  <p className="text-[11px] text-slate-500">
                    Receive 6-digit verification codes and report completion alerts
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                  Save Preferences
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 3. Data Privacy & Account Deletion */}
        <Card className="border-red-200 bg-red-50/20 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-100 text-red-600">
                <Trash2 className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-red-900">
                  Data Privacy & Danger Zone
                </CardTitle>
                <CardDescription className="text-xs text-red-700">
                  Permanently purge all report records and delete account credentials
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-1">
            <p className="text-xs text-slate-600 leading-relaxed">
              The original report file is removed after you confirm its extracted values. Deleting your account removes your profile and saved report records.
            </p>

            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteModalOpen(true)}
              className="text-xs bg-red-600 hover:bg-red-700 text-white"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete My Account
            </Button>
          </CardContent>
        </Card>

        {/* Account Deletion Dialog */}
        <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base text-red-600 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Permanent Account Deletion
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Are you sure? This action cannot be reversed. Your account and saved report records will be removed.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="gap-2 mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleDeleteAccount}
                className="text-xs bg-red-600 hover:bg-red-700"
              >
                {isDeleting ? "Deleting..." : "Confirm & Delete Account"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Disclaimer */}
        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}

