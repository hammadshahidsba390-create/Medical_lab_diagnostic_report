"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  History,
  Search,
  FileText,
  Trash2,
  Eye,
  AlertTriangle,
  Sparkles,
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
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { useToast } from "@/components/ui/ToastProvider";
import { listReports, getReport, deleteReport, batchDeleteReports, submitFeedback } from "@/lib/api";
import type { ReportListItem, ReportDetail, ReportListResponse } from "@/types";
import { REPORT_CATEGORIES, isReportCategoryId, type ReportCategoryId } from "@/lib/report-categories";

type HistoryCategory = "all" | ReportCategoryId | string;

const HISTORY_CATEGORY_ICONS: Record<ReportCategoryId, typeof Activity> = {
  auto: Sparkles,
  blood: Droplets,
  urine: FlaskConical,
  metabolic: Activity,
  lipid: Heart,
  liver: Layers,
  thyroid: Zap,
  kidney: Microscope,
  electrolytes: Dna,
  cardiac: Heart,
  coagulation: Activity,
};

function getReportHistoryCategory(report: ReportListItem): string {
  if (isReportCategoryId(report.category)) return report.category;

  const text = `${report.report_type || ""} ${report.filename || ""}`.toLowerCase();
  if (text.includes("urine") || text.includes("urinalysis")) return "urine";
  if (text.includes("lipid") || text.includes("cholesterol") || text.includes("triglyceride")) return "lipid";
  if (text.includes("liver") || text.includes("lft")) return "liver";
  if (text.includes("thyroid") || text.includes("tsh")) return "thyroid";
  if (text.includes("cardiac") || text.includes("troponin") || text.includes("bnp")) return "cardiac";
  if (text.includes("coagulation") || text.includes("d-dimer")) return "coagulation";
  if (text.includes("electrolyte")) return "electrolytes";
  if (text.includes("kidney") || text.includes("renal")) return "kidney";
  if (text.includes("metabolic") || text.includes("glucose") || text.includes("hba1c")) return "metabolic";
  if (text.includes("blood") || text.includes("cbc") || text.includes("hemoglobin")) return "blood";
  return "other";
}

const getExplanationText = (exp?: unknown): string => {
  if (!exp) return "";
  if (typeof exp === "string") return exp;
  if (typeof exp === "object" && exp !== null && "text" in exp) {
    return String((exp as { text?: unknown }).text || "");
  }
  return "";
};

function HistoryContent() {
  const { token, isAdmin } = useAuth();
  const toast = useToast();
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
      // Keep the selected category in sync with navigations that change the query string.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategoryTab(tab);
    }
  }, [searchParams]);

  // Selected report detail modal
  const [selectedReport, setSelectedReport] = useState<ReportDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Delete modal
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Batch selection & bulk delete modal
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteOpen, setIsBatchDeleteOpen] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [batchDeleteError, setBatchDeleteError] = useState<string | null>(null);

  // Feedback modal
  const [feedbackCategory, setFeedbackCategory] = useState("clinical_accuracy");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const fetchReports = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await listReports<ReportListResponse>(token, 1, isAdmin ? scope : "my");
      setReports(res.reports || []);
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setIsLoading(false);
    }
  }, [token, isAdmin, scope]);

  useEffect(() => {
    // Reports are loaded from the API when the active account or scope changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReports();
  }, [fetchReports]);

  const handleOpenDetail = async (id: string) => {
    if (!token) return;
    setIsDetailOpen(true);
    setIsDetailLoading(true);
    try {
      const data = await getReport<ReportDetail>(id, token);
      setSelectedReport(data);
    } catch (err) {
      console.error("Could not fetch report details:", err);
      toast.error("Could not open report", err instanceof Error ? err.message : "Failed to fetch report details.");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !reportToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteReport(reportToDelete, token);
      setReports((prev) => prev.filter((r) => r.id !== reportToDelete));
      setSelectedIds((prev) => prev.filter((id) => id !== reportToDelete));
      setReportToDelete(null);
      if (selectedReport?.id === reportToDelete) {
        setIsDetailOpen(false);
      }
      toast.success("Report deleted", "The report record has been removed.");
    } catch (err) {
      console.error("Failed to delete report:", err);
      const msg = err instanceof Error ? err.message : "Failed to delete report. Please try again.";
      setDeleteError(msg);
      toast.error("Delete failed", msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelectReport = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBatchDelete = async (targetIds: string[]) => {
    if (!token || targetIds.length === 0) return;
    setIsBatchDeleting(true);
    setBatchDeleteError(null);
    try {
      const res = await batchDeleteReports(targetIds, token);
      const deletedSet = new Set(res.deleted_ids);
      setReports((prev) => prev.filter((r) => !deletedSet.has(r.id)));
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      if (selectedReport && deletedSet.has(selectedReport.id)) {
        setIsDetailOpen(false);
      }
      setIsBatchDeleteOpen(false);
      toast.success(
        `Deleted ${res.deleted_count} report${res.deleted_count === 1 ? "" : "s"}`,
        res.skipped_ids.length > 0 ? `${res.skipped_ids.length} item(s) could not be deleted.` : undefined
      );
    } catch (err) {
      console.error("Failed to delete selected reports:", err);
      const msg = err instanceof Error ? err.message : "Batch deletion failed. Please try again.";
      setBatchDeleteError(msg);
      toast.error("Batch delete failed", msg);
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !feedbackMessage.trim()) return;
    try {
      await submitFeedback(feedbackCategory, feedbackMessage, token);
      setFeedbackSent(true);
      toast.success("Feedback submitted", "Thank you for helping improve LabReport AI.");
      setTimeout(() => {
        setIsFeedbackOpen(false);
        setFeedbackSent(false);
        setFeedbackMessage("");
      }, 1500);
    } catch (err) {
      console.error("Failed to submit feedback:", err);
      toast.error("Feedback failed", err instanceof Error ? err.message : "Could not submit feedback.");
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
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary-800 border border-primary-200">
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
    const fileName = (report.filename || "").toLowerCase();
    const repType = (report.report_type || "").toLowerCase();
    const combined = `${fileName} ${repType}`;
    const matchesSearch = combined.includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || report.overall_status === statusFilter;

    const matchesCategory = categoryTab === "all"
      || (isReportCategoryId(categoryTab)
        ? getReportHistoryCategory(report) === categoryTab
        : repType.includes(categoryTab.replace("-", " ").toLowerCase()) || combined.includes(categoryTab.replace("-", " ").toLowerCase()));

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const visibleReportIds = filteredReports.map((r) => r.id);
  const visibleSelectedIds = selectedIds.filter((id) => visibleReportIds.includes(id));
  const allVisibleSelected =
    visibleReportIds.length > 0 && visibleSelectedIds.length === visibleReportIds.length;

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleReportIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleReportIds])));
    }
  };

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
              Review, filter, and inspect your saved blood, urine, and organ panel reports
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <div className="flex items-center rounded-lg border border-slate-300 bg-white p-1 text-xs">
                <button
                  onClick={() => setScope("all")}
                  className={`px-3 py-1 font-bold rounded-md transition-colors ${scope === "all"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  All Patient Reports
                </button>
                <button
                  onClick={() => setScope("my")}
                  className={`px-3 py-1 font-bold rounded-md transition-colors ${scope === "my"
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

        <section aria-label="Filter report history by panel" className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-navy-900">Report sections</h2>
            <p className="mt-1 text-xs text-slate-500">Choose a panel to see matching saved reports.</p>
          </div>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
            {[
              { id: "all", label: "All reports", icon: History },
              ...REPORT_CATEGORIES.map((category) => ({
                id: category.id,
                label: category.label,
                icon: HISTORY_CATEGORY_ICONS[category.id],
              })),
            ].map((filter) => {
              const FilterIcon = filter.icon;
              const isSelected = categoryTab === filter.id;
              const count = filter.id === "all"
                ? reports.length
                : reports.filter((report) => getReportHistoryCategory(report) === filter.id).length;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setCategoryTab(filter.id)}
                  className={`flex min-h-[64px] items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card ${isSelected ? "border-primary-500 bg-primary-50 text-primary-900 ring-2 ring-primary-500/15" : "border-slate-200 bg-white text-slate-700 hover:border-primary-200"}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <FilterIcon aria-hidden="true" className={`h-4 w-4 shrink-0 ${isSelected ? "text-primary-700" : "text-slate-500"}`} />
                    <span className="min-w-0 whitespace-normal text-xs font-semibold leading-tight">{filter.label}</span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${isSelected ? "bg-primary-700 text-white" : "bg-slate-100 text-slate-600"}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </section>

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

        {/* Batch Action Toolbar */}
        {visibleSelectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/90 px-4 py-2.5 text-xs shadow-xs">
            <span className="font-bold text-blue-950">
              {visibleSelectedIds.length} report{visibleSelectedIds.length !== 1 ? "s" : ""} selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedIds([])}
                className="h-8 border-slate-300 bg-white text-xs text-slate-700"
              >
                Clear Selection
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setBatchDeleteError(null);
                  setIsBatchDeleteOpen(true);
                }}
                className="h-8 bg-red-600 hover:bg-red-700 text-xs text-white font-semibold"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete Selected ({visibleSelectedIds.length})
              </Button>
            </div>
          </div>
        )}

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
                      <th className="py-3 pl-4 pr-2 w-10">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAllVisible}
                          aria-label="Select all visible reports"
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-4">Report Document</th>
                      <th className="py-3 px-4">Upload Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Clinical Finding</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredReports.map((report) => (
                      <tr
                        key={report.id}
                        className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(report.id) ? "bg-blue-50/40" : ""}`}
                      >
                        <td className="py-3.5 pl-4 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(report.id)}
                            onChange={() => toggleSelectReport(report.id)}
                            aria-label={`Select report ${report.filename || report.report_type || report.id}`}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4">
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
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto printable-dialog">
            <DialogHeader className="no-print">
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

            {/* Print-only clean clinical header */}
            {selectedReport && (
              <div className="hidden print:block pb-3 mb-3 border-b-2 border-slate-900">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-extrabold text-slate-950">MedReport AI</h1>
                    <p className="text-xs text-slate-600 font-semibold">Clinical Laboratory Diagnostic Summary</p>
                  </div>
                  <div className="text-right text-xs text-slate-700">
                    <p className="font-bold capitalize text-slate-900">{selectedReport.report_type || "Diagnostic Panel"}</p>
                    <p>Report Date: {new Date(selectedReport.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
            )}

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

                {/* Executive Clinical Summary */}
                {selectedReport.results && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-blue-950">
                        <Activity className="h-4 w-4 text-blue-700" />
                        <span>Automated Specimen & Panel Summary</span>
                      </div>
                      <Badge variant="outline" className="bg-white border-blue-300 text-blue-800 text-[10px] font-bold">
                        {selectedReport.report_type?.toLowerCase().includes("urine") ? "🧪 Specimen: Urine" : "🩸 Specimen: Blood"}
                      </Badge>
                    </div>
                    <div className="text-slate-700 leading-relaxed font-medium">
                      This report was automatically identified as <strong className="text-slate-900">{selectedReport.report_type}</strong> based on extracted test biomarkers.
                      Out of <strong className="text-slate-900">{selectedReport.results.length}</strong> evaluated biomarkers,{" "}
                      <strong className="text-emerald-700">
                        {selectedReport.results.filter((r) => r.flag === "normal").length}
                      </strong>{" "}
                      are within the printed reference range, and{" "}
                      <strong className="text-amber-800">
                        {selectedReport.results.filter((r) => r.flag === "high" || r.flag === "low").length}
                      </strong>{" "}
                      fall outside the printed bounds.
                    </div>
                    <div className="text-[11px] text-slate-500 pt-1 border-t border-blue-200/60">
                      Educational summary for clinical consultation. Discuss any out-of-range findings with your doctor.
                    </div>
                  </div>
                )}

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
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 print:max-h-none print:overflow-visible">
                      {selectedReport.results
                        ?.filter((r) => getExplanationText(r.explanation))
                        .sort((a, b) => {
                          const aFlagged = a.flag === "high" || a.flag === "low" ? 0 : 1;
                          const bFlagged = b.flag === "high" || b.flag === "low" ? 0 : 1;
                          return aFlagged - bFlagged;
                        })
                        .map((res, idx) => (
                          <div
                            key={idx}
                            className={`rounded-lg border p-3.5 text-xs space-y-1.5 break-inside-avoid ${
                              res.flag === "high" || res.flag === "low"
                                ? "border-amber-300 bg-amber-50/70"
                                : "border-slate-300 bg-slate-50"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 flex items-center gap-2">
                                {res.canonical_name || res.raw_name}
                                <span className="font-mono text-slate-500 font-normal">
                                  ({res.value_text || res.value_num} {res.unit})
                                </span>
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

                {/* Print-only educational disclaimer */}
                <div className="hidden print:block pt-4 mt-6 border-t border-slate-300 text-[10px] text-slate-500 text-center leading-relaxed">
                  Medical Notice: This educational summary is generated to assist personal review and consultation with your doctor. It does not replace professional medical evaluation. Please review all test results with your healthcare provider.
                </div>
              </div>
            ) : null}

            <DialogFooter className="flex items-center justify-between sm:justify-between pt-2 border-t border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="text-xs border-slate-300 font-semibold"
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" /> Print Report
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsDetailOpen(false);
                    setIsFeedbackOpen(true);
                  }}
                  className="text-xs text-slate-600 hover:text-slate-900"
                >
                  <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Feedback
                </Button>
              </div>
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

            {deleteError && (
              <div role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {deleteError}
              </div>
            )}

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

        {/* ── BATCH DELETE CONFIRMATION MODAL ─────────────────────────── */}
        <Dialog open={isBatchDeleteOpen} onOpenChange={setIsBatchDeleteOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base text-red-600 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Delete {visibleSelectedIds.length} Selected Report{visibleSelectedIds.length !== 1 ? "s" : ""}?
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Are you sure you want to permanently remove the {visibleSelectedIds.length} selected report{visibleSelectedIds.length !== 1 ? "s" : ""}? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>

            {batchDeleteError && (
              <div role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {batchDeleteError}
              </div>
            )}

            <DialogFooter className="mt-4 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBatchDeleteOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={isBatchDeleting || visibleSelectedIds.length === 0}
                onClick={() => handleBatchDelete(visibleSelectedIds)}
                className="text-xs bg-red-600 hover:bg-red-700"
              >
                {isBatchDeleting ? "Deleting..." : `Delete ${visibleSelectedIds.length} Report${visibleSelectedIds.length !== 1 ? "s" : ""}`}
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
