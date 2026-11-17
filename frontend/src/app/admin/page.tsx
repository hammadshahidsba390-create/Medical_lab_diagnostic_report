"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Shield,
  Activity,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Users,
  MessageSquare,
  Database,
  Search,
  RefreshCw,
  Trash2,
  Droplets,
  FlaskConical,
  Eye,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/providers/AuthProvider";
import { getAdminStats, getAdminFeedback, listReports } from "@/lib/api";
import type { ReportListItem } from "@/types";

interface FeedbackItem {
  id?: string;
  user_id: string;
  category: string;
  message: string;
  created_at?: string;
}

interface AdminData {
  total_reports: number;
  reports_today: number;
  extraction_failures: number;
  top_biomarkers: { name: string; category?: string; count: number }[];
}

export default function AdminPage() {
  const { user, token, isAdmin, isLoading: authLoading } = useAuth();

  const [stats, setStats] = useState<AdminData | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [allReports, setAllReports] = useState<ReportListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [reportSearch, setReportSearch] = useState("");

  const loadAdminTelemetry = async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);

    try {
      const [statsData, fbData, reportsData] = await Promise.all([
        getAdminStats<AdminData>(token),
        getAdminFeedback<{ feedback: FeedbackItem[] }>(token),
        listReports(token, 1, "all"),
      ]);
      setStats(statsData);
      setFeedback(fbData.feedback || []);
      setAllReports((reportsData as any).reports || []);
    } catch (err: any) {
      setError(err.message || "Access denied. Administrator permissions required.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && token) {
      loadAdminTelemetry();
    }
  }, [authLoading, token]);

  // ── Derived real stats from reports ──────────────────────────────
  const derivedStats = useMemo(() => {
    const total = allReports.length;
    const deleted = allReports.filter((r) => r.status === "deleted").length;
    const active = total - deleted;
    const totalBiomarkers = allReports.reduce((s, r) => s + (r.result_count || 0), 0);
    const totalFlagged = allReports.reduce((s, r) => s + (r.flagged_count || 0), 0);
    return { total, deleted, active, totalBiomarkers, totalFlagged };
  }, [allReports]);

  if (!authLoading && !isAdmin) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-600">
            <Shield className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Administrator Access Required</h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            You are signed in as <strong>{user?.email}</strong> with standard patient privileges. The telemetry dashboard is restricted to administrators.
          </p>
          <Link href="/dashboard" className="inline-block mt-2">
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  const filteredBiomarkers = (stats?.top_biomarkers || []).filter((b) =>
    b.name.toLowerCase().includes(catalogSearch.toLowerCase())
  );

  const filteredReports = allReports.filter((r) =>
    (r.filename || r.report_type || "").toLowerCase().includes(reportSearch.toLowerCase())
  );

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                System Telemetry &amp; Operational Analytics
              </h1>
              <Badge variant="destructive" className="text-xs">
                Admin Mode
              </Badge>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Live operational metrics, all user reports (including soft-deleted), and feedback tickets
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={loadAdminTelemetry}
            className="text-xs self-start sm:self-auto"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh Telemetry
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Operational KPI Metric Cards */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FileText className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Reports</span>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              {isLoading ? "—" : derivedStats.total}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">All reports across all users</p>
          </Card>

          <Card className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Activity className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Reports</span>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              {isLoading ? "—" : derivedStats.active}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Non-deleted user reports</p>
          </Card>

          <Card className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">User-Deleted</span>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              {isLoading ? "—" : derivedStats.deleted}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Soft-deleted, still auditable</p>
          </Card>

          <Card className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <MessageSquare className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Feedback Tickets</span>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              {isLoading ? "—" : feedback.length}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Patient and provider notes</p>
          </Card>
        </div>

        {/* ── All Reports Table (with soft-deleted shown) ────────── */}
        <Card className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                All User Reports (Audit View)
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Includes soft-deleted reports for administrative audit. {derivedStats.totalBiomarkers} total biomarkers · {derivedStats.totalFlagged} flagged.
              </CardDescription>
            </div>
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search reports..."
                className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-2 text-xs"
              />
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No reports found.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-5">Report ID</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">File / Type</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Biomarkers</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.map((r) => {
                    const isDeleted = r.status === "deleted";
                    const title = (r.filename || r.report_type || "").toLowerCase();
                    const isUrine = title.includes("urine") || title.includes("urinalysis");
                    const isBlood = title.includes("cbc") || title.includes("blood") || title.includes("hemo");

                    return (
                      <tr key={r.id} className={`hover:bg-slate-50/80 transition-colors ${isDeleted ? "bg-red-50/30" : ""}`}>
                        <td className="py-3 px-5 font-mono font-semibold text-slate-700 text-[11px]">
                          {r.id.slice(0, 8)}…
                        </td>
                        <td className="py-3 px-4 text-slate-500 text-[11px]">
                          {r.user_id ? r.user_id.slice(0, 8) + "…" : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                              isUrine ? "bg-amber-100 text-amber-700" : isBlood ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"
                            }`}>
                              {isUrine ? <FlaskConical className="h-3 w-3" /> : isBlood ? <Droplets className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                            </div>
                            <span className="font-semibold text-slate-900 truncate max-w-[180px]">
                              {r.filename || r.report_type || "Diagnostic Panel"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {isUrine ? "🧪 Urinalysis" : isBlood ? "🩸 Hematology" : "🩺 General"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px]">
                          <span className="font-semibold text-slate-800">{r.result_count || 0}</span>
                          {(r.flagged_count || 0) > 0 && (
                            <span className="ml-1 text-red-500 font-bold">({r.flagged_count} ⚠)</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {isDeleted ? (
                            <Badge variant="destructive" className="text-[10px] font-bold px-2 py-0.5">
                              <Trash2 className="mr-1 h-3 w-3" /> Deleted by User
                            </Badge>
                          ) : (
                            <StatusBadge status={r.overall_status || "normal"} />
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-[11px] font-medium">
                          {new Date(r.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* Biomarker Catalog & User Feedback */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Biomarker Catalog (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Normalizer Biomarker Catalog
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Deterministic alias mapping across lab nomenclature
                  </CardDescription>
                </div>
                <div className="relative w-48">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search catalog..."
                    className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-2 text-xs"
                  />
                </div>
              </CardHeader>

              <CardContent className="pt-1">
                {isLoading ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : filteredBiomarkers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No biomarkers matching search.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 max-h-96 overflow-y-auto pr-1">
                    {filteredBiomarkers.map((b, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 hover:bg-white hover:border-blue-300 transition-colors"
                      >
                        <p className="font-bold text-xs text-slate-900">{b.name}</p>
                        <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
                          <span className="capitalize">{b.category || "General"}</span>
                          <span className="font-mono text-blue-600 font-semibold">{b.count || 0} hits</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* User Feedback & Architecture (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-slate-900">
                  User Feedback &amp; Observations
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Clinical accuracy reports submitted by users
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-1">
                {isLoading ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : feedback.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No user feedback submissions logged yet.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {feedback.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900 capitalize">
                            {item.category?.replace(/_/g, " ") || "Feedback"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            User {item.user_id?.slice(0, 6)}...
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Architecture Card */}
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Database className="h-4 w-4 text-blue-600" />
                  <span>Clinical Architecture Compliance</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  FastAPI Rule Engine: Deterministic range checking with HS256 JWT auth. Uploaded buffers are wiped from process memory upon row confirmation. Soft-deleted reports remain auditable by admin.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Clinical Disclaimer */}
        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}
