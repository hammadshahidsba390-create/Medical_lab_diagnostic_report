"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  History,
  Search,
  Filter,
  FileText,
  Trash2,
  Eye,
  Calendar,
  AlertTriangle,
  Sparkles,
  Stethoscope,
  X,
  MessageSquare,
  CheckCircle2,
  RefreshCw,
  Printer,
  Droplets,
  FlaskConical,
  Heart,
  Activity,
  Layers,
  Microscope,
  Zap,
  Dna,
  HelpCircle,
  Info
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { useAuth } from "@/providers/AuthProvider";
import { listReports, getReport, deleteReport, submitFeedback } from "@/lib/api";
import type { ReportListItem, ReportDetail } from "@/types";

type HistoryCategory =
  | "all"
  | "blood"
  | "urine"
  | "metabolic"
  | "lipid"
  | "liver"
  | "thyroid"
  | "kidney"
  | "electrolytes";

const getExplanationText = (exp: any): string => {
  if (!exp) return "";
  if (typeof exp === "string") return exp;
  if (typeof exp === "object" && exp.text) return exp.text;
  return "";
};

function HistoryContent() {
  const { token, isAdmin, user } = useAuth();
  const searchParams = useSearchParams();
  const tabParam = (searchParams.get("tab") as HistoryCategory) || "all";

  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryTab, setCategoryTab] = useState<HistoryCategory>(tabParam);
  const [scope, setScope] = useState<"my" | "all">(isAdmin ? "all" : "my");

  useEffect(() => {
    const tab = searchParams.get("tab") as HistoryCategory;
    if (tab) {
      setCategoryTab(tab);
    }
  }, [searchParams]);

  // Selected report detail modal
  const [selectedReport, setSelectedReport] = useState<ReportDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Delete modal
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Feedback modal
  const [feedbackCategory, setFeedbackCategory] = useState("clinical_accuracy");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const fetchReports = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await listReports(token, 1, isAdmin ? scope : "my");
      setReports(res.reports || []);
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [token, scope]);

  const handleOpenDetail = async (id: string) => {
    if (!token) return;
    setIsDetailOpen(true);
    setIsDetailLoading(true);
    try {
      const data = await getReport(id, token);
      setSelectedReport(data);
    } catch (err) {
      console.error("Could not fetch report details:", err);
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !reportToDelete) return;
    setIsDeleting(true);
    try {
      await deleteReport(reportToDelete, token);
      setReports(reports.filter((r) => r.id !== reportToDelete));
      setReportToDelete(null);
      if (selectedReport?.id === reportToDelete) {
        setIsDetailOpen(false);
      }
    } catch (err) {
      console.error("Failed to delete report:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !feedbackMessage.trim()) return;
    try {
      await submitFeedback(feedbackCategory, feedbackMessage, token);
      setFeedbackSent(true);
      setTimeout(() => {
        setIsFeedbackOpen(false);
        setFeedbackSent(false);
        setFeedbackMessage("");
      }, 1500);
    } catch (err) {
      console.error("Failed to submit feedback:", err);
    }
  };

  // Helper to detect test icon
  const getReportIcon = (name: string = "") => {
    const lower = name.toLowerCase();
    if (lower.includes("urine") || lower.includes("urinalysis")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 border border-amber-200">
          <FlaskConical className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("cbc") || lower.includes("blood") || lower.includes("hemo")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-800 border border-red-200">
          <Droplets className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("lipid") || lower.includes("cholesterol")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-800 border border-rose-200">
          <Heart className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("liver") || lower.includes("lft") || lower.includes("sgpt") || lower.includes("sgot")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-800 border border-orange-200">
          <Microscope className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("thyroid") || lower.includes("tsh")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-800 border border-violet-200">
          <Zap className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("kidney") || lower.includes("renal") || lower.includes("creatinine") || lower.includes("bun")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800 border border-sky-200">
          <Layers className="h-4 w-4" />
        </div>
      );
    }
    if (lower.includes("electrolyte") || lower.includes("sodium") || lower.includes("potassium")) {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800 border border-teal-200">
          <Dna className="h-4 w-4" />
        </div>
      );
    }
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200">
        <Activity className="h-4 w-4" />
      </div>
    );
  };

  // Filtered reports
  const filteredReports = reports.filter((report) => {
    const title = (report.filename || report.report_type || "Diagnostic Panel").toLowerCase();
    const matchesSearch = title.includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || report.overall_status === statusFilter;

    let matchesCategory = true;
    if (categoryTab === "blood") {
      matchesCategory = title.includes("cbc") || title.includes("blood") || title.includes("hemo");
    } else if (categoryTab === "urine") {
      matchesCategory = title.includes("urine") || title.includes("urinalysis");
    } else if (categoryTab === "metabolic") {
      matchesCategory = title.includes("metabolic") || title.includes("glucose") || title.includes("cmp") || title.includes("hba1c");
    } else if (categoryTab === "lipid") {
      matchesCategory = title.includes("lipid") || title.includes("cholesterol") || title.includes("triglyceride");
    } else if (categoryTab === "liver") {
      matchesCategory = title.includes("liver") || title.includes("lft") || title.includes("sgpt") || title.includes("sgot") || title.includes("bilirubin") || title.includes("alt") || title.includes("ast");
    } else if (categoryTab === "thyroid") {
      matchesCategory = title.includes("thyroid") || title.includes("tsh") || title.includes("t3") || title.includes("t4");
    } else if (categoryTab === "kidney") {
      matchesCategory = title.includes("kidney") || title.includes("renal") || title.includes("creatinine") || title.includes("bun") || title.includes("egfr");
    } else if (categoryTab === "electrolytes") {
      matchesCategory = title.includes("electrolyte") || title.includes("sodium") || title.includes("potassium") || title.includes("chloride");
    }

    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-300">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Diagnostic Report History
              </h1>
              <Badge variant="outline" className="border-slate-400 bg-white text-slate-700 text-xs font-semibold">
                Records Portal
              </Badge>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Review, filter, and inspect previously evaluated Blood, Urine, and Organ diagnostic reports
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <div className="flex items-center rounded-lg border border-slate-300 bg-white p-1 text-xs">
                <button
                  onClick={() => setScope("all")}
                  className={`px-3 py-1 font-bold rounded-md transition-colors ${
                    scope === "all"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  All Patient Reports
                </button>
                <button
                  onClick={() => setScope("my")}
                  className={`px-3 py-1 font-bold rounded-md transition-colors ${
                    scope === "my"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  My Reports Only
                </button>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsFeedbackOpen(true)}
              className="text-xs border-slate-300"
            >
              <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Submit Feedback
            </Button>
          </div>
        </div>

        {/* ── SEPARATE REPORT CATEGORY FILTER TABS ────────────────────── */}
        <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-slate-200">
          <button
            onClick={() => setCategoryTab("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
          >
            All Reports ({reports.length})
          </button>

          <button
            onClick={() => setCategoryTab("blood")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "blood"
                ? "bg-red-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-red-50"
            }`}
          >
            <Droplets className="h-3.5 w-3.5" />
            <span>Blood Reports (CBC)</span>
          </button>

          <button
            onClick={() => setCategoryTab("urine")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "urine"
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-amber-50"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Urine Reports</span>
          </button>

          <button
            onClick={() => setCategoryTab("lipid")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "lipid"
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-rose-50"
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Lipid Profiles</span>
          </button>

          <button
            onClick={() => setCategoryTab("metabolic")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "metabolic"
                ? "bg-emerald-700 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-emerald-50"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Metabolic (CMP)</span>
          </button>

          <button
            onClick={() => setCategoryTab("liver")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "liver"
                ? "bg-orange-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-orange-50"
            }`}
          >
            <Microscope className="h-3.5 w-3.5" />
            <span>Liver (LFT)</span>
          </button>

          <button
            onClick={() => setCategoryTab("thyroid")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "thyroid"
                ? "bg-violet-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-violet-50"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Thyroid</span>
          </button>

          <button
            onClick={() => setCategoryTab("kidney")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "kidney"
                ? "bg-sky-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-sky-50"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Kidney (Renal)</span>
          </button>

          <button
            onClick={() => setCategoryTab("electrolytes")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              categoryTab === "electrolytes"
                ? "bg-teal-600 text-white shadow-xs"
                : "bg-white border border-slate-300 text-slate-700 hover:bg-teal-50"
            }`}
          >
            <Dna className="h-3.5 w-3.5" />
            <span>Electrolytes</span>
          </button>
        </div>

        {/* Filters & Search Controls */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by test name, filename, or biomarker..."
              className="pl-9 bg-white text-xs border-slate-300"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Findings</option>
              <option value="normal">Normal</option>
              <option value="monitor">Monitor Required</option>
              <option value="elevated">Elevated / High</option>
              <option value="critical">Critical</option>
            </select>

            <Button
              variant="outline"
              size="icon"
              onClick={fetchReports}
              title="Refresh reports"
              className="h-10 w-10 shrink-0 border-slate-300 bg-white"
            >
              <RefreshCw className="h-4 w-4 text-slate-700" />
            </Button>
          </div>
        </div>

        {/* Reports Table Card (High Contrast) */}
        <Card className="border-slate-300 bg-white shadow-sm clinical-watermark">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-3">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">No matching reports found</h3>
                <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                  {searchTerm || statusFilter !== "all" || categoryTab !== "all"
                    ? `No reports match your current filter (${categoryTab.toUpperCase()}).`
                    : "No lab reports have been confirmed in your profile yet."}
                </p>
                <Link href="/upload" className="inline-block mt-4">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                    Upload a Diagnostic Report
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-300">
                    <tr>
                      <th className="py-3 px-5">Report Document</th>
                      <th className="py-3 px-4">Upload Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Clinical Finding</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredReports.map((report) => (
                      <tr key={report.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            {getReportIcon(report.filename || report.report_type)}
                            <div>
                              <p className="font-bold text-xs text-slate-900">
                                {report.filename || report.report_type || "Diagnostic Panel"}
                              </p>
                              <p className="text-[11px] text-slate-500 capitalize font-medium">
                                {report.report_type || "Lab Evaluation"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 font-medium">
                          {new Date(report.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700 capitalize">
                            {report.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={report.overall_status || "normal"} />
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetail(report.id)}
                            className="h-8 text-xs border-slate-300 text-slate-800 hover:text-blue-600 hover:border-blue-500 font-bold"
                          >
                            <Eye className="mr-1 h-3.5 w-3.5" /> Inspect
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setReportToDelete(report.id)}
                            className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete report"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── REPORT DETAIL MODAL (EASY TO UNDERSTAND EXPLANATIONS) ─────────────────────────────────────── */}
        <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between text-base">
                <span className="font-bold text-slate-900">Diagnostic Report Details</span>
                {selectedReport && (
                  <StatusBadge status={selectedReport.overall_status} />
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Deterministic biomarker values and plain-English educational translations
              </DialogDescription>
            </DialogHeader>

            {isDetailLoading ? (
              <div className="py-12 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : selectedReport ? (
              <div className="space-y-5 py-2">
                {/* Meta details */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-slate-100 rounded-xl text-xs border border-slate-200">
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Report Category</span>
                    <span className="font-bold text-slate-900 capitalize">
                      {selectedReport.report_type || "Diagnostic Panel"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Analyzed Date</span>
                    <span className="font-semibold text-slate-900">
                      {new Date(selectedReport.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">Total Biomarkers</span>
                    <span className="font-semibold text-slate-900">
                      {selectedReport.results?.length || 0} evaluated
                    </span>
                  </div>
                </div>

                {/* Biomarkers Table */}
                <div className="rounded-xl border border-slate-300 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-300">
                      <tr>
                        <th className="py-2.5 px-3">Biomarker</th>
                        <th className="py-2.5 px-3">Result Value</th>
                        <th className="py-2.5 px-3">Reference Bounds</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedReport.results?.map((res, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {res.canonical_name || res.raw_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                            {res.value_text || res.value_num} {res.unit}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 font-medium">
                            {res.range_text || "Standard"}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusBadge status={res.flag} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Plain-English AI Explanations */}
                {selectedReport.results?.some((r) => getExplanationText(r.explanation)) && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Sparkles className="h-4 w-4 text-blue-600" />
                      <span>Plain-English Educational Explanations (Easy to Understand)</span>
                    </div>
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {selectedReport.results
                        ?.filter((r) => getExplanationText(r.explanation))
                        .map((res, idx) => (
                          <div key={idx} className="rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-xs space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">
                                {res.canonical_name || res.raw_name}
                              </span>
                              <StatusBadge status={res.flag} />
                            </div>
                            <p className="text-slate-700 leading-relaxed font-medium">
                              {getExplanationText(res.explanation)}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <DialogFooter className="flex items-center justify-between sm:justify-between pt-2 border-t border-slate-200">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="text-xs border-slate-300 font-semibold"
              >
                <Printer className="mr-1.5 h-3.5 w-3.5" /> Print Report
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsDetailOpen(false)}
                className="text-xs"
              >
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── DELETE CONFIRMATION MODAL ───────────────────────────────── */}
        <Dialog open={!!reportToDelete} onOpenChange={() => setReportToDelete(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base text-red-600 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Confirm Report Deletion
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Are you sure you want to permanently delete this report record? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="mt-4 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReportToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleDelete}
                className="text-xs bg-red-600 hover:bg-red-700"
              >
                {isDeleting ? "Deleting..." : "Permanently Delete"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── FEEDBACK MODAL ─────────────────────────────────────────── */}
        <Dialog open={isFeedbackOpen} onOpenChange={setIsFeedbackOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base text-slate-900">
                Submit Report Feedback
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Help us improve parsing accuracy and medical explanation clarity
              </DialogDescription>
            </DialogHeader>

            {feedbackSent ? (
              <div className="py-8 text-center text-emerald-600 space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8" />
                <p className="text-sm font-bold">Thank you for your feedback!</p>
              </div>
            ) : (
              <form onSubmit={handleSendFeedback} className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={feedbackCategory}
                    onChange={(e) => setFeedbackCategory(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700"
                  >
                    <option value="clinical_accuracy">Biomarker / Range Extraction</option>
                    <option value="explanation_clarity">AI Explanation Clarity</option>
                    <option value="missing_biomarker">Missing Biomarker in Catalog</option>
                    <option value="general">General Application Feedback</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Message / Observation</label>
                  <textarea
                    rows={4}
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Describe any extraction discrepancies or feedback..."
                    required
                    className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                </div>

                <DialogFooter className="gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsFeedbackOpen(false)}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                  >
                    Send Feedback
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Clinical Disclaimer */}
        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}

export default function HistoryPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-xs text-slate-500 font-medium">Loading clinical history...</p>
      </div>
    }>
      <HistoryContent />
    </Suspense>
  );
}
