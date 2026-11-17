"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  FileText,
  Upload,
  AlertTriangle,
  MoreVertical,
  ChevronDown,
  Search,
  Filter,
  Activity,
  Heart,
  Droplets,
  FlaskConical,
  ArrowUpRight,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/providers/AuthProvider";
import { listReports } from "@/lib/api";
import type { ReportListItem } from "@/types";
import {
  MiniBarChart,
  MiniSparkline,
  MiniBarOrange,
  IngestionTrendChart,
  StemLeafLollipopChart,
  DarkNavyBarChart,
} from "@/components/dashboard/MedicalCharts";

export default function DashboardPage() {
  const { user, token, isAdmin } = useAuth();
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tableSearch, setTableSearch] = useState("");

  useEffect(() => {
    async function fetchDashboardData() {
      if (!token) return;
      try {
        const res = await listReports(token, 1, isAdmin ? "all" : "my");
        const list = res.reports || [];
        setReports(list);
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDashboardData();
  }, [token, isAdmin]);

  // ── Derive ALL numbers from real data ─────────────────────────────
  const stats = useMemo(() => {
    const totalReports = reports.length;
    const evaluatedBiomarkers = reports.reduce(
      (sum, r) => sum + (r.result_count || 0),
      0
    );
    const flaggedFindings = reports.reduce(
      (sum, r) => sum + (r.flagged_count || 0),
      0
    );
    const normalFindings = evaluatedBiomarkers - flaggedFindings;

    const bloodReports = reports.filter((r) => {
      const t = (r.filename || r.report_type || "").toLowerCase();
      return t.includes("cbc") || t.includes("blood") || t.includes("hemo") || r.report_type?.toLowerCase().includes("blood");
    }).length;

    const urineReports = reports.filter((r) => {
      const t = (r.filename || r.report_type || "").toLowerCase();
      return t.includes("urine") || t.includes("urinalysis") || r.report_type?.toLowerCase().includes("urine");
    }).length;

    return {
      totalReports,
      evaluatedBiomarkers,
      flaggedFindings,
      normalFindings,
      bloodReports,
      urineReports,
    };
  }, [reports]);

  const filteredReports = reports.filter((r) =>
    (r.filename || r.report_type || "Diagnostic Panel")
      .toLowerCase()
      .includes(tableSearch.toLowerCase())
  );

  return (
    <AppShell>
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* ── 1. Top Header ────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Welcome back, {isAdmin ? "Administrator" : (user?.email?.split("@")[0] || "User")}
              </h1>
              {isAdmin ? (
                <span className="rounded-lg bg-amber-500/10 border border-amber-300 text-amber-800 px-2.5 py-0.5 text-xs font-bold">
                  🛡️ Admin Audit Mode
                </span>
              ) : (
                <span className="rounded-lg bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-0.5 text-xs font-bold">
                  👤 Patient Account
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              {isAdmin
                ? "Full administrative audit: tracking live reports, evaluated biomarkers, and clinical telemetry across all users."
                : "Track, manage and review your verified blood & urine laboratory reports."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/upload">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm shadow-blue-500/20 px-4 py-2.5 rounded-xl">
                <Upload className="mr-2 h-4 w-4" />
                Upload Diagnostic Report
              </Button>
            </Link>
          </div>
        </div>

        {/* ── 2. Top 3 KPI Cards — 100% REAL DATA ──────────────────── */}
        <div className="grid gap-5 md:grid-cols-3">
          {/* Card 1: Total Reports */}
          <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
            <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-700 font-bold">
                    <Activity className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-700">Total Reports</span>
                </div>
                <button className="text-slate-400 hover:text-slate-600">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-extrabold text-slate-900">
                    {isLoading ? "—" : stats.totalReports.toLocaleString()}
                  </h3>
                  <p className="mt-2 text-[11px] text-slate-400 font-medium">
                    {stats.totalReports === 0
                      ? "Upload a report to get started"
                      : "Reports analyzed to date"}
                  </p>
                </div>
                <MiniBarChart />
              </div>
            </Card>
          </motion.div>

          {/* Card 2: Evaluated Biomarkers */}
          <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
            <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700 font-bold">
                    <FileText className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-700">Evaluated Biomarkers</span>
                </div>
                <button className="text-slate-400 hover:text-slate-600">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-extrabold text-slate-900">
                    {isLoading ? "—" : stats.evaluatedBiomarkers.toLocaleString()}
                  </h3>
                  <p className="mt-2 text-[11px] text-slate-400 font-medium">
                    {stats.evaluatedBiomarkers === 0
                      ? "No biomarkers evaluated yet"
                      : `${stats.normalFindings} normal · ${stats.flaggedFindings} flagged`}
                  </p>
                </div>
                <MiniSparkline />
              </div>
            </Card>
          </motion.div>

          {/* Card 3: Flagged Findings */}
          <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
            <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-600 font-bold">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-700">Flagged Findings</span>
                </div>
                <button className="text-slate-400 hover:text-slate-600">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-extrabold text-slate-900">
                    {isLoading ? "—" : stats.flaggedFindings.toLocaleString()}
                  </h3>
                  <p className="mt-2 text-[11px] text-slate-400 font-medium">
                    {stats.flaggedFindings === 0
                      ? "No out-of-range markers detected"
                      : "Biomarkers outside reference range"}
                  </p>
                </div>
                <MiniBarOrange />
              </div>
            </Card>
          </motion.div>
        </div>

        {/* ── 3. Middle Section: Statistics + Specimen Cards ────────── */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Biomarker Ingestion Statistics (8 cols) */}
          <div className="lg:col-span-8">
            <Card className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs h-full flex flex-col justify-between">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-600 font-bold">
                      <Activity className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-extrabold text-slate-900">
                      Biomarker Ingestion Statistics
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 shadow-2xs">
                      <span>All time</span>
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                </div>

                {/* Sub Metrics — REAL DATA */}
                <div className="flex items-center gap-10 mb-6">
                  <div>
                    <span className="text-xs text-slate-400 font-medium">Total Processed</span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-extrabold text-slate-900">
                        {isLoading ? "—" : stats.evaluatedBiomarkers.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="h-9 w-px bg-slate-200" />

                  <div>
                    <span className="text-xs text-slate-400 font-medium">Within Reference Range</span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-extrabold text-slate-900">
                        {isLoading ? "—" : stats.normalFindings.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trend Chart */}
              {stats.totalReports === 0 && !isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
                    <FileText className="h-6 w-6" />
                  </div>
                  <p className="text-xs text-slate-500 max-w-xs">
                    No biomarker data yet — upload a report to view live statistics.
                  </p>
                </div>
              ) : (
                <div className="pt-2">
                  <IngestionTrendChart />
                </div>
              )}
            </Card>
          </div>

          {/* Right: Two Specimen Cards (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Blood / Hematology Card */}
            <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
              <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 text-red-600 font-bold">
                      <Droplets className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-extrabold text-slate-900">
                      Hematology &amp; Blood Reports
                    </span>
                  </div>
                  <button className="text-slate-400 hover:text-slate-600">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-2">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-slate-900">
                        {isLoading ? "—" : stats.bloodReports.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {stats.bloodReports === 0 ? "No blood reports yet" : "Blood specimens analyzed"}
                    </span>
                  </div>

                  <div className="w-40">
                    <StemLeafLollipopChart />
                  </div>
                </div>
              </Card>
            </motion.div>

            {/* Urinalysis & Kidney Panel Card */}
            <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
              <div
                className="rounded-2xl p-5 shadow-md relative overflow-hidden"
                style={{
                  backgroundColor: "#131b2e",
                  backgroundImage: "radial-gradient(#273552 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white font-bold backdrop-blur-xs">
                      <FlaskConical className="h-4 w-4 text-amber-400" />
                    </div>
                    <span className="text-xs font-bold text-white tracking-wide">
                      Urinalysis &amp; Kidney Panel
                    </span>
                  </div>
                  <button className="text-slate-400 hover:text-white">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-end justify-between mt-3">
                  <div className="w-1/2">
                    <DarkNavyBarChart />
                  </div>

                  <div className="text-right">
                    <h4 className="text-2xl font-extrabold text-white">
                      {isLoading ? "—" : stats.urineReports.toLocaleString()}
                    </h4>
                    <p className="text-[10px] text-slate-400">
                      {stats.urineReports === 0 ? "No urine reports yet" : "Urine specimens analyzed"}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* ── 4. Recent Diagnostic Reports Table ───────────────────── */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600 font-bold">
                <Heart className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Recent Diagnostic Reports
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Keep track of your laboratory findings and verified clinical bounds.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search report..."
                  className="h-9 w-56 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <Link href="/history">
                <Button variant="outline" size="sm" className="h-9 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-slate-500" />
                  <span>Filters</span>
                </Button>
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
                  <FileText className="h-6 w-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">No reports on record</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Upload a PDF or image scan of a diagnostic report to populate clinical telemetry.
                </p>
                <Link href="/upload" className="inline-block mt-4">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl">
                    <Upload className="mr-1.5 h-3.5 w-3.5" /> Upload Test
                  </Button>
                </Link>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-100">
                  <tr>
                    <th className="py-3.5 px-6">Serial Number ↓</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Report Name</th>
                    <th className="py-3.5 px-4">Specimen Category</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.slice(0, 5).map((r, idx) => {
                    const title = (r.filename || r.report_type || "Diagnostic Panel").toLowerCase();
                    const isUrine = title.includes("urine") || title.includes("urinalysis");
                    const isBlood = title.includes("cbc") || title.includes("blood") || title.includes("hemo");
                    const isLipid = title.includes("lipid") || title.includes("cholesterol");

                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-6 font-mono font-bold text-slate-800">
                          #REP-00{idx + 1}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 font-medium">
                          {new Date(r.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isUrine
                                ? "bg-amber-100 text-amber-700"
                                : isBlood
                                ? "bg-red-100 text-red-600"
                                : isLipid
                                ? "bg-rose-100 text-rose-600"
                                : "bg-blue-100 text-blue-600"
                            }`}>
                              {isUrine ? (
                                <FlaskConical className="h-3.5 w-3.5" />
                              ) : isBlood ? (
                                <Droplets className="h-3.5 w-3.5" />
                              ) : (
                                <FileText className="h-3.5 w-3.5" />
                              )}
                            </div>
                            <span className="font-bold text-slate-900">
                              {r.filename || r.report_type || "Diagnostic Panel"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 capitalize">
                            {isUrine ? "🧪 Urinalysis" : isBlood ? "🩸 Hematology (CBC)" : isLipid ? "🫀 Lipid Profile" : "🩺 General Lab"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={r.overall_status || "normal"} />
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <Link href="/history">
                            <Button variant="ghost" size="sm" className="h-8 text-xs font-bold text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg">
                              Inspect <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* Clinical Disclaimer */}
        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}
