"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Shield,
  Activity,
  FileText,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Database,
  Search,
  RefreshCw,
  Trash2,
  Droplets,
  FlaskConical,
  Plus,
  Pencil,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { AdminTelemetryCharts, type AdminTelemetryStats } from "@/components/admin/AdminTelemetryCharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import { useAuth } from "@/providers/AuthProvider";
import {
  getAdminStats,
  getAdminFeedback,
  deleteFeedback,
  listReports,
  getAdminBiomarkers,
  createBiomarker,
  updateBiomarker,
  deleteBiomarker,
  type BiomarkerItem,
} from "@/lib/api";
import type { ReportListItem } from "@/types";

interface FeedbackItem {
  id?: string;
  user_id: string;
  user_email?: string;
  category: string;
  message: string;
  created_at?: string;
}

export default function AdminPage() {
  const { user, token, isAdmin, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const [stats, setStats] = useState<AdminTelemetryStats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [allReports, setAllReports] = useState<ReportListItem[]>([]);
  const [biomarkers, setBiomarkers] = useState<BiomarkerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [feedbackTopicFilter, setFeedbackTopicFilter] = useState("all");
  const [dismissingFeedbackId, setDismissingFeedbackId] = useState<string | null>(null);

  // Add / Edit Biomarker Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBiomarker, setEditingBiomarker] = useState<BiomarkerItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addSuccessMsg, setAddSuccessMsg] = useState<string | null>(null);
  const [addErrorMsg, setAddErrorMsg] = useState<string | null>(null);

  // Delete Biomarker Modal State
  const [biomarkerToDelete, setBiomarkerToDelete] = useState<BiomarkerItem | null>(null);
  const [isDeletingBiomarker, setIsDeletingBiomarker] = useState(false);
  const [deleteBioError, setDeleteBioError] = useState<string | null>(null);
  const [deleteBioSuccess, setDeleteBioSuccess] = useState<string | null>(null);

  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Cardiac");
  const [formUnit, setFormUnit] = useState("");
  const [formAliases, setFormAliases] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSourceUrl, setFormSourceUrl] = useState("");

  const loadAdminTelemetry = useCallback(async (showToast = false) => {
    if (!token || !isAdmin) return;
    setIsLoading(true);
    setError(null);

    try {
      const [statsData, fbData, reportsData, bioData] = await Promise.all([
        getAdminStats<AdminTelemetryStats>(token),
        getAdminFeedback<{ feedback: FeedbackItem[] }>(token),
        listReports(token, 1, "all"),
        getAdminBiomarkers(token).catch(() => ({ biomarkers: [], total: 0 })),
      ]);
      setStats(statsData);
      setFeedback(fbData.feedback || []);
      setAllReports(reportsData.reports || []);
      setBiomarkers(bioData.biomarkers || []);
      if (showToast) {
        toast.success("Telemetry refreshed", "Metrics and governance audit logs are up to date.");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Access denied. Administrator permissions required.";
      setError(msg);
      if (showToast) {
        toast.error("Telemetry load failed", msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [token, isAdmin, toast]);

  const openCreateModal = () => {
    setEditingBiomarker(null);
    setFormName("");
    setFormCategory("Cardiac");
    setFormUnit("");
    setFormAliases("");
    setFormDescription("");
    setFormSourceUrl("");
    setAddErrorMsg(null);
    setAddSuccessMsg(null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (bio: BiomarkerItem) => {
    setEditingBiomarker(bio);
    setFormName(bio.name);
    setFormCategory(bio.category || "General");
    setFormUnit(bio.unit || "");
    setFormAliases((bio.aliases || []).join(", "));
    setFormDescription(bio.description || "");
    setFormSourceUrl(bio.source_url || "");
    setAddErrorMsg(null);
    setAddSuccessMsg(null);
    setIsAddModalOpen(true);
  };

  const handleSaveBiomarker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !formName.trim()) return;
    setIsSubmitting(true);
    setAddErrorMsg(null);
    setAddSuccessMsg(null);

    try {
      const aliasList = formAliases
        .split(/[,;\n]/)
        .map((a) => a.trim())
        .filter(Boolean);

      const payload = {
        name: formName.trim(),
        category: formCategory.trim() || "General",
        unit: formUnit.trim(),
        description: formDescription.trim(),
        source_url: formSourceUrl.trim(),
        aliases: aliasList.length > 0 ? aliasList : [formName.trim()],
      };

      if (editingBiomarker) {
        const res = await updateBiomarker(editingBiomarker.id, payload, token);
        const savedName = res.biomarker?.name || formName;
        setAddSuccessMsg(`"${savedName}" updated in catalog!`);
        toast.success("Biomarker updated", `"${savedName}" changes are active in the normalizer.`);
      } else {
        const res = await createBiomarker(payload, token);
        const savedName = res.biomarker?.name || formName;
        setAddSuccessMsg(`"${savedName}" added successfully to catalog!`);
        toast.success("Biomarker added", `"${savedName}" is now recognized automatically.`);
      }

      const updated = await getAdminBiomarkers(token);
      setBiomarkers(updated.biomarkers || []);

      setTimeout(() => {
        setIsAddModalOpen(false);
        setEditingBiomarker(null);
        setAddSuccessMsg(null);
      }, 900);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save biomarker.";
      setAddErrorMsg(msg);
      toast.error("Save biomarker failed", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBiomarker = async () => {
    if (!token || !biomarkerToDelete) return;
    setIsDeletingBiomarker(true);
    setDeleteBioError(null);
    setDeleteBioSuccess(null);

    try {
      await deleteBiomarker(biomarkerToDelete.id, token);
      const removedName = biomarkerToDelete.name;
      setDeleteBioSuccess(`"${removedName}" removed from normalizer catalog.`);
      toast.success("Biomarker removed", `"${removedName}" removed from normalizer catalog.`);
      const updated = await getAdminBiomarkers(token);
      setBiomarkers(updated.biomarkers || []);

      setTimeout(() => {
        setBiomarkerToDelete(null);
        setDeleteBioSuccess(null);
      }, 700);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove biomarker.";
      setDeleteBioError(msg);
      toast.error("Remove biomarker failed", msg);
    } finally {
      setIsDeletingBiomarker(false);
    }
  };

  const handleDismissFeedback = async (feedbackId?: string) => {
    if (!token || !feedbackId) return;
    setDismissingFeedbackId(feedbackId);
    try {
      await deleteFeedback(feedbackId, token);
      setFeedback((prev) => prev.filter((item) => item.id !== feedbackId));
      toast.success("Feedback dismissed", "Entry removed from moderation queue.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to dismiss feedback.";
      toast.error("Dismiss failed", msg);
    } finally {
      setDismissingFeedbackId(null);
    }
  };

  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isAddModalOpen && !isSubmitting) {
        setIsAddModalOpen(false);
        setEditingBiomarker(null);
      } else if (biomarkerToDelete && !isDeletingBiomarker) {
        setBiomarkerToDelete(null);
      }
    };
    if (isAddModalOpen || biomarkerToDelete) {
      window.addEventListener("keydown", handleEscapeKey);
      return () => window.removeEventListener("keydown", handleEscapeKey);
    }
    return undefined;
  }, [isAddModalOpen, isSubmitting, biomarkerToDelete, isDeletingBiomarker]);

  useEffect(() => {
    if (authLoading || !token || !isAdmin) return;
    let cancelled = false;
    const fetchInitialTelemetry = async () => {
      await Promise.resolve();
      if (!cancelled) {
        await loadAdminTelemetry(false);
      }
    };
    void fetchInitialTelemetry();
    return () => {
      cancelled = true;
    };
  }, [authLoading, token, isAdmin, loadAdminTelemetry]);

  // ── Derived real stats from reports ──────────────────────────────
  const derivedStats = useMemo(() => {
    const total = stats?.total_reports ?? allReports.length;
    const deleted = stats?.deleted_reports ?? allReports.filter((r) => r.status === "deleted").length;
    const active = stats?.active_reports ?? (total - deleted);
    const totalBiomarkers = stats?.total_biomarkers_evaluated ?? allReports.reduce((s, r) => s + (r.result_count || 0), 0);
    const totalFlagged = stats?.flagged_biomarkers ?? allReports.reduce((s, r) => s + (r.flagged_count || 0), 0);
    return { total, deleted, active, totalBiomarkers, totalFlagged };
  }, [stats, allReports]);

  const feedbackByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of feedback) {
      const key = item.category || "general";
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [feedback]);

  const filteredFeedback = useMemo(() => {
    if (feedbackTopicFilter === "all") return feedback;
    return feedback.filter((item) => (item.category || "general") === feedbackTopicFilter);
  }, [feedback, feedbackTopicFilter]);

  const filteredBiomarkers = useMemo(() => {
    if (!catalogSearch.trim()) return biomarkers;
    const q = catalogSearch.toLowerCase();
    return biomarkers.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.category || "").toLowerCase().includes(q) ||
        (b.aliases || []).some((a) => a.toLowerCase().includes(q))
    );
  }, [biomarkers, catalogSearch]);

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
            onClick={() => void loadAdminTelemetry(true)}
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

        {/* Live Telemetry & Governance Analytics Charts */}
        <AdminTelemetryCharts
          stats={stats}
          feedbackByCategory={feedbackByCategory}
          isLoading={isLoading}
        />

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
                            <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${isUrine ? "bg-amber-100 text-amber-700" : isBlood ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"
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
                            <span className="ml-1 font-bold text-amber-800">({r.flagged_count} flagged)</span>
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
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base font-bold text-slate-900">
                      Normalizer Biomarker Catalog
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200 font-bold">
                      {biomarkers.length} Tests
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-slate-500">
                    Dynamic alias mapping — new tests recognized instantly without code changes
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative w-40">
                    <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Search tests..."
                      className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-2 text-xs"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={openCreateModal}
                    className="h-8 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-2.5 shadow-xs"
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add Test
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="pt-1">
                {isLoading ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : filteredBiomarkers.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                    <p>No biomarkers matching &ldquo;{catalogSearch}&rdquo;.</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        openCreateModal();
                        setFormName(catalogSearch);
                      }}
                      className="text-xs text-blue-600 border-blue-200"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add &ldquo;{catalogSearch}&rdquo; as a new test
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 max-h-[480px] overflow-y-auto pr-1">
                    {filteredBiomarkers.map((b) => (
                      <div
                        key={b.id || b.name}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 hover:bg-white hover:border-blue-300 transition-colors flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1">
                            <p className="font-bold text-xs text-slate-900 leading-tight">{b.name}</p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-slate-200/80 text-slate-700">
                                {b.category || "General"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBiomarkerToDelete(b);
                                  setDeleteBioError(null);
                                  setDeleteBioSuccess(null);
                                }}
                                title={`Remove "${b.name}" from catalog`}
                                aria-label={`Remove ${b.name} from catalog`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          {b.unit && (
                            <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                              Unit: <span className="font-semibold text-slate-700">{b.unit}</span>
                            </p>
                          )}
                          {b.description && (
                            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                              {b.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1 items-center min-w-0">
                            {b.aliases && b.aliases.length > 0 ? (
                              <>
                                {b.aliases.slice(0, 3).map((alias, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-medium text-blue-700 truncate max-w-[100px]"
                                  >
                                    {alias}
                                  </span>
                                ))}
                                {b.aliases.length > 3 && (
                                  <span className="text-[9px] text-slate-400 self-center">
                                    +{b.aliases.length - 3}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">No aliases</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              title={`Edit "${b.name}"`}
                              aria-label={`Edit ${b.name}`}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-all cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBiomarkerToDelete(b);
                                setDeleteBioError(null);
                                setDeleteBioSuccess(null);
                              }}
                              title={`Remove "${b.name}" from catalog`}
                              aria-label={`Remove ${b.name} from catalog`}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-red-600 bg-red-50/50 hover:bg-red-100 hover:text-red-700 border border-red-200/80 transition-all cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          </div>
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
              <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    User Feedback &amp; Moderation
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Review, filter, or dismiss user feedback submissions
                  </CardDescription>
                </div>
                <select
                  aria-label="Filter feedback by topic"
                  value={feedbackTopicFilter}
                  onChange={(e) => setFeedbackTopicFilter(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 focus:border-blue-500 focus:outline-hidden"
                >
                  <option value="all">All Topics ({feedback.length})</option>
                  <option value="clinical_accuracy">Accuracy</option>
                  <option value="explanation_clarity">AI Clarity</option>
                  <option value="missing_biomarker">Catalog Gap</option>
                  <option value="checklist_feedback">Checklist</option>
                  <option value="general">General</option>
                </select>
              </CardHeader>

              <CardContent className="pt-1">
                {isLoading ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : filteredFeedback.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    {feedback.length === 0
                      ? "No user feedback submissions logged yet."
                      : "No feedback entries match the selected topic filter."}
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {filteredFeedback.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 hover:bg-white hover:border-slate-300 transition-all shadow-2xs"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-slate-900 capitalize text-xs truncate">
                              {item.category?.replace(/_/g, " ") || "Feedback"}
                            </span>
                            <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-white border border-slate-200 text-slate-700 shrink-0">
                              {item.category === "clinical_accuracy"
                                ? "Accuracy"
                                : item.category === "explanation_clarity"
                                  ? "AI Clarity"
                                  : item.category === "missing_biomarker"
                                    ? "Catalog Gap"
                                    : item.category === "checklist_feedback"
                                      ? "Checklist"
                                      : "General"}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {item.created_at
                              ? new Date(item.created_at).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                              : "Recent"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed font-normal bg-white p-2.5 rounded-lg border border-slate-100">
                          &ldquo;{item.message}&rdquo;
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono gap-2">
                          <span className="truncate">
                            User: <strong>{item.user_email || `User ${item.user_id?.slice(0, 8)}...`}</strong>
                          </span>
                          {item.id && (
                            <button
                              type="button"
                              disabled={dismissingFeedbackId === item.id}
                              onClick={() => void handleDismissFeedback(item.id)}
                              aria-label={`Dismiss feedback ${item.id}`}
                              title="Mark resolved & dismiss feedback"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-sans text-[10px] font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              <Trash2 aria-hidden="true" className="h-3 w-3" />
                              {dismissingFeedbackId === item.id ? "Dismissing..." : "Dismiss"}
                            </button>
                          )}
                        </div>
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

      {/* ── Add / Edit Biomarker Modal ─────────────────────────────── */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-edit-biomarker-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setIsAddModalOpen(false);
              setEditingBiomarker(null);
            }
          }}
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <FlaskConical aria-hidden="true" className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="add-edit-biomarker-title" className="text-base font-bold text-slate-900">
                    {editingBiomarker ? `Edit ${editingBiomarker.name}` : "Add New Lab Test"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingBiomarker
                      ? "Changes take effect immediately in normalizer alias resolution"
                      : "Instantly recognized by normalizer for all future lab report uploads"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close lab test dialog"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingBiomarker(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            {addErrorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{addErrorMsg}</span>
              </div>
            )}

            {addSuccessMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{addSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveBiomarker} className="space-y-4">
              {/* Test Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Canonical Test Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. D-Dimer, Cardiac Troponin I, Ferritin"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Category & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden"
                  >
                    <option value="Cardiac">Cardiac</option>
                    <option value="Coagulation">Coagulation</option>
                    <option value="Iron Study">Iron Study</option>
                    <option value="CBC">CBC / Hematology</option>
                    <option value="Metabolic">Metabolic / Kidney</option>
                    <option value="Lipid Profile">Lipid Profile</option>
                    <option value="Liver Function">Liver Function</option>
                    <option value="Urinalysis">Urinalysis</option>
                    <option value="Thyroid">Thyroid / Hormones</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Default Unit
                  </label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. ng/mL, ug/L, mg/dL"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Aliases */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-0.5">
                  Report Aliases / Variations
                </label>
                <p className="text-[11px] text-slate-400 mb-1.5">
                  Comma-separated variations that printed lab reports might call this test.
                </p>
                <input
                  type="text"
                  value={formAliases}
                  onChange={(e) => setFormAliases(e.target.value)}
                  placeholder="e.g. D-Dimer, D Dimer, FDP, Fibrin D-dimer"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Clinical Description
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. Evaluates blood clotting or deep vein thrombosis (DVT)..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={isSubmitting}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting || !formName.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingBiomarker
                      ? "Save Changes"
                      : "Save Test to Catalog"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Remove Biomarker Confirmation Modal ───────────────────── */}
      {biomarkerToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-biomarker-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingBiomarker) {
              setBiomarkerToDelete(null);
            }
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Trash2 aria-hidden="true" className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="remove-biomarker-title" className="text-base font-bold text-slate-900">Remove from Catalog</h3>
                  <p className="text-xs text-slate-500">Normalizer catalog management</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close remove biomarker confirmation"
                onClick={() => {
                  if (!isDeletingBiomarker) setBiomarkerToDelete(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            {deleteBioError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{deleteBioError}</span>
              </div>
            )}

            {deleteBioSuccess && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{deleteBioSuccess}</span>
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-2">
              <p>
                Are you sure you want to remove <strong className="text-slate-900 font-semibold">{biomarkerToDelete.name}</strong> from the normalizer catalog?
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 space-y-1">
                <div><span className="font-semibold text-slate-700">Category:</span> {biomarkerToDelete.category || "General"}</div>
                {biomarkerToDelete.unit && <div><span className="font-semibold text-slate-700">Unit:</span> {biomarkerToDelete.unit}</div>}
                {biomarkerToDelete.aliases && biomarkerToDelete.aliases.length > 0 && (
                  <div><span className="font-semibold text-slate-700">Aliases:</span> {biomarkerToDelete.aliases.join(", ")}</div>
                )}
              </div>
              <p className="text-amber-700 text-[11px]">
                Future lab report extractions will no longer automatically match this canonical biomarker unless re-added.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeletingBiomarker}
                onClick={() => setBiomarkerToDelete(null)}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isDeletingBiomarker}
                onClick={handleDeleteBiomarker}
                className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                {isDeletingBiomarker ? "Removing..." : "Remove Test"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
