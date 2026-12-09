"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Stethoscope,
  Trash2,
  Plus,
  ArrowRight,
  RotateCcw,
  Printer,
  Info,
  Layers,
  Droplets,
  FlaskConical,
  Heart,
  Activity,
  Flame,
  HelpCircle,
  ShieldAlert,
  Microscope,
  Zap,
  MessageSquare
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RangeBar } from "@/components/ui/RangeBar";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  uploadReport,
  confirmReportRows,
  explainReport,
  getChecklist,
  submitFeedback,
  type ExtractedReportRow
} from "@/lib/api";
import { LottieScanningLaser } from "@/components/3d/MedicalVisuals";
import type { OverallStatus } from "@/types";
import { REPORT_CATEGORIES, normalizeCategoryId, type ReportCategoryId } from "@/lib/report-categories";

type FlowPhase = "upload" | "scanning" | "review" | "results";
type ReportCategory = ReportCategoryId;

const CATEGORY_ICONS: Record<ReportCategory, typeof Activity> = {
  auto: Sparkles,
  blood: Droplets,
  urine: FlaskConical,
  metabolic: Activity,
  lipid: Heart,
  liver: Layers,
  thyroid: Flame,
  kidney: Microscope,
  electrolytes: Zap,
  cardiac: Heart,
  coagulation: ShieldAlert,
};

interface ResultRow {
  id?: string;
  name?: string;
  raw_name: string;
  canonical_name?: string | null;
  value_text?: string;
  value?: string;
  value_num?: number | null;
  unit: string;
  reference_range?: string;
  range_text?: string;
  flag: "low" | "normal" | "high" | "unknown";
  explanation?: string | { text?: string } | null;
}

interface ConfirmRowsResponse {
  results: ResultRow[];
  overall_status?: OverallStatus;
}

interface ChecklistResponse {
  questions?: Array<{ id: string; text: string; ticked?: boolean }>;
}

const getExplanationText = (exp: ResultRow["explanation"]): string => {
  if (!exp) return "";
  if (typeof exp === "string") return exp;
  if (typeof exp === "object" && exp.text) return exp.text;
  return "";
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function getNumericRange(rangeText: string) {
  const match = rangeText.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/i);
  if (!match) return null;
  const low = Number(match[1]);
  const high = Number(match[2]);
  return Number.isFinite(low) && Number.isFinite(high) && high > low ? { low, high } : null;
}

function getNumericValue(value: ResultRow) {
  if (typeof value.value_num === "number" && Number.isFinite(value.value_num)) return value.value_num;
  const parsed = Number.parseFloat(value.value || value.value_text || "");
  return Number.isFinite(parsed) ? parsed : null;
}

function UploadPageContent({ categoryParam }: { categoryParam: string | null }) {
  const { token } = useAuth();
  const toast = useToast();

  const [phase, setPhase] = useState<FlowPhase>("upload");
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory>(
    categoryParam ? normalizeCategoryId(categoryParam) : "blood",
  );
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reportId, setReportId] = useState<string>("");
  const [candidateRows, setCandidateRows] = useState<ExtractedReportRow[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [overallStatus, setOverallStatus] = useState<OverallStatus>("normal");
  const [error, setError] = useState<string | null>(null);
  const [loadingExplains, setLoadingExplains] = useState(false);
  const [checklist, setChecklist] = useState<{ id: string; text: string; checked?: boolean }[]>([]);
  const [showChecklist, setShowChecklist] = useState(false);
  const selectedCategoryInfo = REPORT_CATEGORIES.find((category) => category.id === selectedCategory);

  // Feedback modal
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState("clinical_accuracy");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackDismissed, setFeedbackDismissed] = useState(false);

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !feedbackMessage.trim()) return;
    try {
      await submitFeedback(feedbackCategory, feedbackMessage, token);
      setFeedbackSent(true);
      setFeedbackDismissed(true);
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

  // File drop handler
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) validateAndSetFile(droppedFile);
  };

  const validateAndSetFile = (f: File) => {
    setError(null);
    const validExtensions = /\.(pdf|jpg|jpeg|png|webp)$/i;
    if (!validExtensions.test(f.name)) {
      setError("Supported file types are PDF, JPG, PNG, and WebP.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("File exceeds maximum allowed size of 10 MB.");
      return;
    }
    setFile(f);
  };

  // Upload & trigger backend OCR
  const handleUploadAndExtract = async () => {
    if (!file || !token) return;
    setPhase("scanning");
    setError(null);

    try {
      const uploadRes = await uploadReport(file, token, selectedCategory);
      setReportId(uploadRes.report_id);

      if (uploadRes.extracted_rows && uploadRes.extracted_rows.length > 0) {
        setCandidateRows(uploadRes.extracted_rows);
        toast.success(
          `Extracted ${uploadRes.extracted_rows.length} test row${uploadRes.extracted_rows.length === 1 ? "" : "s"}`,
          "Please verify values against your report before confirming."
        );
      } else {
        // Never invent results for a user's real report. The review step allows manual entry.
        setCandidateRows([]);
        toast.info("Manual review ready", "No values were extracted automatically; add rows directly below.");
      }
      setPhase("review");
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "File upload failed. Please try again.");
      setError(msg);
      toast.error("Upload failed", msg);
      setPhase("upload");
    }
  };

  // Pre-configured diagnostic panels for quick testing
  const handleLoadSample = async (type: "cbc" | "urine" | "metabolic" | "lipid" | "liver" | "thyroid" | "kidney" | "electrolytes") => {
    if (!token) return;
    setPhase("scanning");
    setError(null);

    let sampleRows: ExtractedReportRow[] = [];
    if (type === "urine") {
      setSelectedCategory("urine");
      sampleRows = [
        { raw_name: "Urine Specific Gravity", value_text: "1.028", unit: "", range_text: "1.005 - 1.030" },
        { raw_name: "Urine pH", value_text: "5.5", unit: "", range_text: "4.5 - 8.0" },
        { raw_name: "Urine Protein", value_text: "28", unit: "mg/dL", range_text: "< 20" },
        { raw_name: "Urine Glucose", value_text: "0", unit: "mg/dL", range_text: "< 15" },
        { raw_name: "Urine Ketones", value_text: "0.5", unit: "mg/dL", range_text: "< 1.0" },
        { raw_name: "Urine Leukocyte Esterase", value_text: "15", unit: "cells/µL", range_text: "< 10" },
        { raw_name: "Urine Urobilinogen", value_text: "0.8", unit: "mg/dL", range_text: "0.2 - 1.0" }
      ];
    } else if (type === "cbc") {
      setSelectedCategory("blood");
      sampleRows = [
        { raw_name: "Hemoglobin", value_text: "11.2", unit: "g/dL", range_text: "12.0 - 16.0" },
        { raw_name: "Hematocrit", value_text: "34.0", unit: "%", range_text: "36.0 - 46.0" },
        { raw_name: "WBC Count", value_text: "6.8", unit: "x10³/µL", range_text: "4.5 - 11.0" },
        { raw_name: "Platelets", value_text: "220", unit: "x10³/µL", range_text: "150 - 450" },
        { raw_name: "RBC Count", value_text: "3.8", unit: "x10⁶/µL", range_text: "4.0 - 5.5" }
      ];
    } else if (type === "metabolic") {
      setSelectedCategory("metabolic");
      sampleRows = [
        { raw_name: "Fasting Blood Glucose", value_text: "128", unit: "mg/dL", range_text: "70 - 100" },
        { raw_name: "HbA1c", value_text: "6.2", unit: "%", range_text: "4.0 - 5.6" },
        { raw_name: "Serum Creatinine", value_text: "0.9", unit: "mg/dL", range_text: "0.6 - 1.2" },
        { raw_name: "Blood Urea Nitrogen (BUN)", value_text: "14", unit: "mg/dL", range_text: "7 - 20" },
        { raw_name: "eGFR", value_text: "88", unit: "mL/min", range_text: "> 60" }
      ];
    } else if (type === "lipid") {
      setSelectedCategory("lipid");
      sampleRows = [
        { raw_name: "Total Cholesterol", value_text: "242", unit: "mg/dL", range_text: "< 200" },
        { raw_name: "LDL Cholesterol", value_text: "145", unit: "mg/dL", range_text: "< 100" },
        { raw_name: "HDL Cholesterol", value_text: "42", unit: "mg/dL", range_text: "> 40" },
        { raw_name: "Triglycerides", value_text: "195", unit: "mg/dL", range_text: "< 150" }
      ];
    } else if (type === "liver") {
      setSelectedCategory("liver");
      sampleRows = [
        { raw_name: "SGPT / ALT", value_text: "64", unit: "U/L", range_text: "7 - 56" },
        { raw_name: "SGOT / AST", value_text: "38", unit: "U/L", range_text: "10 - 40" },
        { raw_name: "Total Bilirubin", value_text: "0.8", unit: "mg/dL", range_text: "0.2 - 1.2" },
        { raw_name: "Alkaline Phosphatase (ALP)", value_text: "92", unit: "U/L", range_text: "44 - 147" }
      ];
    } else if (type === "thyroid") {
      setSelectedCategory("thyroid");
      sampleRows = [
        { raw_name: "Thyroid Stimulating Hormone (TSH)", value_text: "5.8", unit: "µIU/mL", range_text: "0.4 - 4.5" },
        { raw_name: "Free T3", value_text: "3.2", unit: "pg/mL", range_text: "2.0 - 4.4" },
        { raw_name: "Free T4", value_text: "1.0", unit: "ng/dL", range_text: "0.8 - 1.8" }
      ];
    } else if (type === "kidney") {
      setSelectedCategory("kidney");
      sampleRows = [
        { raw_name: "Serum Creatinine", value_text: "1.4", unit: "mg/dL", range_text: "0.6 - 1.2" },
        { raw_name: "Blood Urea Nitrogen (BUN)", value_text: "24", unit: "mg/dL", range_text: "7 - 20" },
        { raw_name: "eGFR", value_text: "54", unit: "mL/min", range_text: "> 60" },
        { raw_name: "Serum Uric Acid", value_text: "7.2", unit: "mg/dL", range_text: "3.5 - 7.2" }
      ];
    } else if (type === "electrolytes") {
      setSelectedCategory("electrolytes");
      sampleRows = [
        { raw_name: "Serum Sodium", value_text: "140", unit: "mmol/L", range_text: "135 - 145" },
        { raw_name: "Serum Potassium", value_text: "4.8", unit: "mmol/L", range_text: "3.5 - 5.0" },
        { raw_name: "Serum Chloride", value_text: "102", unit: "mmol/L", range_text: "96 - 106" },
        { raw_name: "Serum Calcium", value_text: "9.4", unit: "mg/dL", range_text: "8.5 - 10.5" }
      ];
    }

    try {
      const blob = new Blob(["%PDF-1.4 SAMPLE REPORT"], { type: "application/pdf" });
      const mockFile = new File([blob], `sample_${type}_report.pdf`, { type: "application/pdf" });
      const uploadRes = await uploadReport(mockFile, token, type === "cbc" ? "blood" : type);
      setReportId(uploadRes.report_id);
      setCandidateRows(sampleRows);
      setPhase("review");
    } catch {
      setReportId("report-" + Date.now());
      setCandidateRows(sampleRows);
      setPhase("review");
    }
  };

  // Row editing in review phase
  const updateRow = (index: number, field: keyof ExtractedReportRow, value: string) => {
    const updated = [...candidateRows];
    updated[index] = { ...updated[index], [field]: value };
    setCandidateRows(updated);
  };

  const addRow = () => {
    setCandidateRows([
      ...candidateRows,
      { raw_name: "", value_text: "", unit: "", range_text: "" }
    ]);
  };

  const removeRow = (index: number) => {
    setCandidateRows(candidateRows.filter((_, i) => i !== index));
  };

  // Confirm extracted rows and run deterministic rule engine
  const handleConfirmRows = async () => {
    if (!token || !reportId) return;
    setError(null);
    const validRows = candidateRows.filter((r) => r.raw_name.trim() && r.value_text.trim());
    if (validRows.length === 0) {
      setError("Please ensure at least one biomarker has a test name and numeric value.");
      return;
    }

    try {
      const confirmed = await confirmReportRows<ConfirmRowsResponse>(reportId, validRows, token);
      setResults(confirmed.results || []);
      setOverallStatus(confirmed.overall_status || "normal");
      setPhase("results");
      toast.success("Report evaluated", `${validRows.length} biomarker${validRows.length === 1 ? "" : "s"} compared against printed ranges.`);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "Failed to confirm report rows.");
      setError(msg);
      toast.error("Evaluation failed", msg);
    }
  };

  // Trigger Gemini AI Explanations
  const handleExplain = async () => {
    if (!token || !reportId) return;
    setLoadingExplains(true);
    try {
      const res = await explainReport<{ results: ResultRow[] }>(reportId, token);
      setResults(res.results || []);
      toast.success("Plain-English explanations ready", "Review each biomarker interpretation below.");
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "The explanation service encountered an error.");
      setError(msg);
      toast.error("Explanation error", msg);
    } finally {
      setLoadingExplains(false);
    }
  };

  // Doctor checklist
  const handleLoadChecklist = async () => {
    if (!token || !reportId) return;
    try {
      const res = await getChecklist<ChecklistResponse>(reportId, token);
      setChecklist(res.questions?.map((question) => ({ id: question.id, text: question.text, checked: false })) || []);
      setShowChecklist(true);
      toast.success("Doctor checklist ready");
    } catch {
      const msg = "Could not retrieve doctor questions checklist.";
      setError(msg);
      toast.error("Checklist failed", msg);
    }
  };

  const toggleChecklistItem = (id: string) => {
    setChecklist(
      checklist.map((q) => (q.id === id ? { ...q, checked: !q.checked } : q))
    );
  };

  const resetAll = () => {
    setPhase("upload");
    setFile(null);
    setReportId("");
    setCandidateRows([]);
    setResults([]);
    setError(null);
    setShowChecklist(false);
  };

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-300">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Review a laboratory report
              </h1>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Choose a report type, upload your file, and review the extracted values before confirming them.
            </p>
          </div>

          {phase !== "upload" && (
            <Button variant="outline" size="sm" onClick={resetAll} className="text-xs border-slate-300">
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Start Over
            </Button>
          )}
        </div>

        {/* Stepper Flow Header */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" aria-label="Report review progress">
          <div
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${phase === "upload" || phase === "scanning"
              ? "bg-primary-50 text-primary-900 shadow-sm"
              : "text-slate-600"
              }`}
            aria-current={phase === "upload" || phase === "scanning" ? "step" : undefined}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-700 text-white text-[11px]">
              1
            </span>
            <span>Upload</span>
          </div>

          <div
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${phase === "review"
              ? "bg-primary-50 text-primary-900 shadow-sm"
              : "text-slate-600"
              }`}
            aria-current={phase === "review" ? "step" : undefined}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-700 text-[11px]">
              2
            </span>
            <span>Review values</span>
          </div>

          <div
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${phase === "results"
              ? "bg-primary-50 text-primary-900 shadow-sm"
              : "text-slate-600"
              }`}
            aria-current={phase === "results" ? "step" : undefined}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-700 text-[11px]">
              3
            </span>
            <span>Results</span>
          </div>
        </div>

        {error && (
          <div role="alert" aria-live="polite" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800 shadow-sm">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* ── PHASE 1: UPLOAD REPORT ────────────────────────────────────── */}
        {phase === "upload" && (
          <div className="space-y-6">
            <section aria-labelledby="category-heading" className="space-y-3">
              <div>
                <h2 id="category-heading" className="text-sm font-semibold text-navy-900">Choose a report section</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">The selected panel helps organize this upload. The confirmed values determine its final history category.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {REPORT_CATEGORIES.map((category) => {
                  const CategoryIcon = CATEGORY_ICONS[category.id];
                  const isSelected = selectedCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedCategory(category.id)}
                      className={`group flex min-h-[106px] flex-col items-start rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover ${isSelected
                        ? "border-primary-500 bg-primary-50 shadow-card ring-2 ring-primary-500/15"
                        : "border-slate-200 bg-white hover:border-primary-200"
                        }`}
                    >
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${isSelected ? "bg-primary-700 text-white" : "bg-primary-50 text-primary-700 group-hover:bg-primary-100"}`}>
                        <CategoryIcon aria-hidden="true" className="h-4 w-4" />
                      </span>
                      <span className="mt-3 text-sm font-semibold text-navy-900">{category.label}</span>
                      <span className="mt-1 text-[11px] leading-4 text-slate-500">{category.detail}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. DRAG & DROP ZONE (WITH CLINICAL WATERMARK) */}
            <Card className="border-slate-300 bg-white shadow-sm clinical-watermark">
              <CardContent className="p-8">
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer ${dragging
                    ? "border-blue-600 bg-blue-50/80"
                    : "border-slate-300 hover:border-blue-500 bg-slate-50/60"
                    }`}
                >
                  <input
                    id="file-input"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    className="sr-only"
                    aria-label="Choose a laboratory report file"
                    onChange={(e) => {
                      if (e.target.files?.[0]) validateAndSetFile(e.target.files[0]);
                    }}
                  />

                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white mb-4 shadow-md shadow-blue-500/20">
                    <Upload className="h-7 w-7" />
                  </div>

                  <h3 className="text-base font-bold text-slate-900">
                    {file ? file.name : `Upload ${selectedCategory.toUpperCase()} report`}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    PDF, JPG, PNG, or WebP. Maximum size: 10 MB.
                  </p>

                  {file && (
                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-blue-100 px-3 py-1 text-xs font-bold text-blue-900 border border-blue-200">
                      <FileText className="h-4 w-4" />
                      <span>Ready · {(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                      <button
                        type="button"
                        aria-label="Remove selected file"
                        onClick={() => setFile(null)}
                        className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-white hover:text-slate-900"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {!file && (
                    <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("file-input")?.click()} className="mt-4 border-slate-300 bg-white text-xs font-semibold">
                      Browse Files
                    </Button>
                  )}
                </div>

                {file && (
                  <div className="mt-6 flex justify-end">
                    <Button
                      onClick={handleUploadAndExtract}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 shadow-sm shadow-blue-500/20"
                    >
                      Read report values
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 3. DEDICATED SAMPLES SECTION (NOW INCLUDES URINE SPECIFICALLY!) */}
            <Card className="border-slate-300 bg-white shadow-sm">
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <FlaskConical className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900">
                      Explore with sample values
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      These examples use sample values so you can explore the review and results screens.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="grid gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-8 pt-4">
                {/* DEDICATED URINE SAMPLE */}
                <button
                  type="button"
                  onClick={() => handleLoadSample("urine")}
                  className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-left hover:border-amber-500 hover:bg-amber-50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-amber-800 font-bold text-xs mb-1">
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>Urine Report</span>
                  </div>
                  <p className="text-[10px] text-slate-600">Specific Gravity, Protein, Ketones</p>
                </button>

                {/* DEDICATED BLOOD CBC SAMPLE */}
                <button
                  type="button"
                  onClick={() => handleLoadSample("cbc")}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-primary-300 hover:bg-primary-50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs mb-1 text-primary-800">
                    <Droplets className="h-3.5 w-3.5" />
                    <span>Blood CBC</span>
                  </div>
                  <p className="text-[10px] text-slate-600">Hgb, RBC, WBC, Platelets</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("metabolic")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Activity className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Metabolic</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Glucose, HbA1c, BUN, eGFR</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("lipid")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Heart className="h-3.5 w-3.5 text-rose-600" />
                    <span>Lipid Profile</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Cholesterol, LDL, HDL, Trig</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("liver")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Layers className="h-3.5 w-3.5 text-orange-600" />
                    <span>Liver Panel</span>
                  </div>
                  <p className="text-[10px] text-slate-500">SGPT/ALT, SGOT/AST, Bilirubin</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("thyroid")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Flame className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Thyroid Panel</span>
                  </div>
                  <p className="text-[10px] text-slate-500">TSH, Free T3, Free T4</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("kidney")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Microscope className="h-3.5 w-3.5 text-teal-600" />
                    <span>Kidney Panel</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Creatinine, BUN, eGFR, Uric Acid</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoadSample("electrolytes")}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-left hover:border-blue-400 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs mb-1">
                    <Zap className="h-3.5 w-3.5 text-cyan-600" />
                    <span>Electrolytes</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Na+, K+, Cl-, Calcium</p>
                </button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── PHASE: SCANNING ───────────────────────────────────────────── */}
        {phase === "scanning" && (
          <Card className="border-slate-300 bg-white py-16 text-center shadow-sm">
            <CardContent className="flex flex-col items-center">
              <div className="mb-6">
                <LottieScanningLaser />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Ingesting & Extracting Diagnostic Data</h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm">
                Optical parsing of candidate biomarkers, reported values, units, and printed reference bounds...
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── PHASE 2: EXTRACTION REVIEW (Editable Table) ────────────────── */}
        {phase === "review" && (
          <div className="space-y-6">
            <Card className="border-slate-300 bg-white shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2 border-b border-slate-100">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Review {selectedCategoryInfo?.label || "report"} values
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Review and adjust values or printed reference bounds before mathematical evaluation
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={addRow} className="text-xs border-slate-300">
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Marker Row
                </Button>
              </CardHeader>

              <CardContent className="p-0">
                {candidateRows.length === 0 && (
                  <div role="status" className="m-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                    <strong>No values were read from this file.</strong> Add the values and printed ranges from your {selectedCategoryInfo?.label.toLowerCase() || "report"} before continuing. We never fill in sample results for an uploaded report.
                  </div>
                )}
                <div className="report-review-table overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100 text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-300">
                      <tr>
                        <th className="py-3 px-4">Biomarker / Test Name</th>
                        <th className="py-3 px-4 w-32">Reported Value</th>
                        <th className="py-3 px-4 w-28">Unit</th>
                        <th className="py-3 px-4 w-44">Printed Reference Range</th>
                        <th className="py-3 px-4 w-12 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {candidateRows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80">
                          <td data-label="Test" className="py-2.5 px-4">
                            <Input
                              value={row.raw_name}
                              onChange={(e) => updateRow(idx, "raw_name", e.target.value)}
                              placeholder="e.g. Urine Protein or Hemoglobin"
                              className="h-8 text-xs font-semibold"
                            />
                          </td>
                          <td data-label="Value" className="py-2.5 px-4">
                            <Input
                              value={row.value_text}
                              onChange={(e) => updateRow(idx, "value_text", e.target.value)}
                              placeholder="e.g. 14.2"
                              className="h-8 text-xs font-mono font-bold"
                            />
                          </td>
                          <td data-label="Unit" className="py-2.5 px-4">
                            <Input
                              value={row.unit}
                              onChange={(e) => updateRow(idx, "unit", e.target.value)}
                              placeholder="e.g. mg/dL"
                              className="h-8 text-xs"
                            />
                          </td>
                          <td data-label="Printed range" className="py-2.5 px-4">
                            <Input
                              value={row.range_text}
                              onChange={(e) => updateRow(idx, "range_text", e.target.value)}
                              placeholder="e.g. 12.0 - 16.0 or < 20"
                              className="h-8 text-xs"
                            />
                          </td>
                          <td data-label="Action" className="py-2.5 px-4 text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeRow(idx)}
                              aria-label={"Remove " + (row.raw_name || "value row")}
                              className="h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50 border-t border-slate-300">
                  <p className="text-xs text-slate-600 font-medium">
                    {candidateRows.length} biomarker{candidateRows.length !== 1 ? "s" : ""} queued for deterministic analysis
                  </p>
                  <Button
                    onClick={handleConfirmRows}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 shadow-sm"
                  >
                    Confirm values and continue
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── PHASE 3 & 4: RESULTS, ANALYSIS & EASY-TO-UNDERSTAND AI EXPLANATIONS ────────────── */}
        {phase === "results" && (
          <div className="space-y-6">
            {/* Overview Status Banner */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4 clinical-watermark sm:p-6">
              <div className="flex items-start gap-4">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${overallStatus === "normal"
                  ? "bg-emerald-100 text-emerald-700"
                  : overallStatus === "critical" || overallStatus === "elevated"
                    ? "bg-amber-100 text-amber-900"
                    : "bg-amber-100 text-amber-800"
                  }`}>
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">Report summary</h2>
                    <StatusBadge status={overallStatus} />
                  </div>
                  <p className="text-sm leading-6 text-slate-600 mt-1">
                    Values are compared with the reference ranges printed on your report. These results are for education only.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap no-print">
                <Button
                  onClick={handleExplain}
                  disabled={loadingExplains}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  {loadingExplains ? "Generating Explanations..." : "Generate Plain-English AI Explanations"}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleLoadChecklist}
                  className="text-xs border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  <Stethoscope className="mr-1.5 h-3.5 w-3.5" />
                  Doctor Checklist
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="text-xs border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" />
                  Print Report
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setIsFeedbackOpen(true)}
                  className="text-xs border-teal-300 bg-teal-50/70 text-teal-800 hover:bg-teal-100 font-semibold cursor-pointer"
                >
                  <MessageSquare className="mr-1.5 h-3.5 w-3.5 text-teal-600" />
                  Feedback
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 no-print">
              {[
                { label: "Within range", flag: "normal" as const },
                { label: "Below range", flag: "low" as const },
                { label: "Above range", flag: "high" as const },
                { label: "Could not compare", flag: "unknown" as const },
              ].map((summary) => (
                <Card key={summary.flag} className="p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-500">{summary.label}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-navy-900">
                    {results.filter((item) => item.flag === summary.flag).length}
                  </p>
                </Card>
              ))}
            </div>

            {/* Executive Clinical Summary */}
            {results.length > 0 && (() => {
              const normalCount = results.filter((r) => r.flag === "normal").length;
              const lowCount = results.filter((r) => r.flag === "low").length;
              const highCount = results.filter((r) => r.flag === "high").length;
              const abnormalCount = lowCount + highCount;
              const totalCount = results.length;

              const isUrine = results.some((r) => {
                const n = (r.canonical_name || r.name || r.raw_name || "").toLowerCase();
                return n.includes("urine") || n.includes("gravity") || n.includes("ketone") || n.includes("urobilinogen");
              });

              const flaggedMarkers = results
                .filter((r) => r.flag === "low" || r.flag === "high")
                .map((r) => `${r.canonical_name || r.name || r.raw_name} (${r.flag === "low" ? "below range" : "above range"})`);

              return (
                <Card className="border border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-sky-50/40 p-5 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-teal-100">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-navy-900">
                          Automated Clinical Report Summary
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Comprehensive overview of evaluated diagnostic biomarkers
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-white border-teal-300 text-teal-800 text-xs font-bold px-2.5 py-1 shrink-0 self-start sm:self-auto">
                      {isUrine ? "🧪 Specimen: Urine (Urinalysis)" : "🩸 Specimen: Blood (Hematology / Metabolic)"}
                    </Badge>
                  </div>

                  <div className="mt-3.5 space-y-2.5 text-xs text-slate-700 leading-relaxed">
                    <p className="font-medium text-slate-900">
                      {abnormalCount === 0 ? (
                        <span>
                          ✅ All <strong className="font-bold">{totalCount}</strong> evaluated biomarkers fall directly within the printed laboratory reference intervals.
                        </span>
                      ) : (
                        <span>
                          Out of <strong className="font-bold">{totalCount}</strong> biomarkers analyzed,{" "}
                          <strong className="text-emerald-700 font-bold">{normalCount}</strong> are within the expected printed range, and{" "}
                          <strong className="text-amber-800 font-bold">{abnormalCount}</strong> marker(s) fall outside the printed reference bounds:{" "}
                          <span className="font-semibold text-slate-900">{flaggedMarkers.join(", ")}</span>.
                        </span>
                      )}
                    </p>

                    <div className="grid sm:grid-cols-2 gap-3 pt-2">
                      <div className="p-3 bg-white/80 rounded-xl border border-slate-200 text-[11px] space-y-1">
                        <span className="font-bold text-slate-900 block">💡 Factors That Influence Lab Results:</span>
                        <p className="text-slate-600">
                          Single values naturally fluctuate based on daily hydration, fasting duration, recent physical exertion, sleep, stress, and specific lab equipment.
                        </p>
                      </div>
                      <div className="p-3 bg-white/80 rounded-xl border border-slate-200 text-[11px] space-y-1">
                        <span className="font-bold text-slate-900 block">📋 Recommended Next Steps:</span>
                        <p className="text-slate-600">
                          Click <strong>Doctor Checklist</strong> above to generate tailored consultation questions to bring to your healthcare provider.
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 pt-1 border-t border-teal-100/70">
                      Educational information only. This is not a diagnosis. Please discuss your results with your doctor.
                    </p>
                  </div>
                </Card>
              );
            })()}

            {/* Results Table */}
            <Card className="border-slate-300 bg-white shadow-sm">
              <CardHeader className="pb-3 border-b border-slate-100">
                <CardTitle className="text-base font-bold text-slate-900">
                  Report values
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Each value is compared with the range printed on your report.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-0">
                <div className="report-results-table overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100 text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-300">
                      <tr>
                        <th scope="col" className="py-3 px-5">Test</th>
                        <th scope="col" className="py-3 px-4">Your value</th>
                        <th scope="col" className="py-3 px-4">Printed range</th>
                        <th scope="col" className="py-3 px-4">Range position</th>
                        <th scope="col" className="py-3 px-4">Range status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {results.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                          <td data-label="Test" className="py-3.5 px-5">
                            <p className="font-bold text-xs text-slate-900">
                              {item.canonical_name || item.name || item.raw_name}
                            </p>
                            {item.canonical_name && item.canonical_name !== item.raw_name && (
                              <p className="text-[11px] text-slate-400">Printed as: {item.raw_name}</p>
                            )}
                          </td>
                          <td data-label="Your value" className="py-3.5 px-4 font-mono font-bold text-xs text-slate-900">
                            {item.value || item.value_text} <span className="font-normal text-slate-500">{item.unit}</span>
                          </td>
                          <td data-label="Printed range" className="py-3.5 px-4 text-xs text-slate-600 font-medium">
                            {item.reference_range || item.range_text || "Standard"} {item.unit}
                          </td>
                          <td data-label="Range position" className="py-3.5 px-4">
                            {getNumericRange(item.reference_range || item.range_text || "") && getNumericValue(item) !== null ? (
                              <RangeBar
                                value={getNumericValue(item) as number}
                                rangeLow={(getNumericRange(item.reference_range || item.range_text || "") as { low: number; high: number }).low}
                                rangeHigh={(getNumericRange(item.reference_range || item.range_text || "") as { low: number; high: number }).high}
                                alternative={(item.canonical_name || item.name || item.raw_name) + ", value " + (item.value || item.value_text || "") + " " + item.unit + ", printed range " + (item.reference_range || item.range_text || "")}
                              />
                            ) : <span className="text-xs text-slate-400">Not available</span>}
                          </td>
                          <td data-label="Range status" className="py-3.5 px-4">
                            <StatusBadge status={item.flag} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* AI EXPLANATIONS SECTION (HIGH-CONTRAST & STRUCTURED FOR EASY UNDERSTANDING) */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Plain-language explanations</h3>
                  <p className="text-xs text-slate-500">Written at an 8th-grade reading level so anyone can understand</p>
                </div>
              </div>

              {results.some((r) => getExplanationText(r.explanation)) ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {results.map((item, idx) => {
                    const expText = getExplanationText(item.explanation);
                    return (
                      <Card key={idx} className="border-slate-300 bg-white shadow-sm hover:border-blue-400 transition-all">
                        <CardHeader className="pb-2 border-b border-slate-100 bg-slate-50/60 rounded-t-xl">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-slate-900">
                              {item.canonical_name || item.name || item.raw_name}
                            </span>
                            <StatusBadge status={item.flag} />
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Reported Value: <strong>{item.value || item.value_text} {item.unit}</strong> (Range: {item.reference_range || item.range_text || "Standard"})
                          </p>
                        </CardHeader>

                        <CardContent className="p-4 space-y-3">
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 uppercase tracking-wide mb-1">
                              <Info className="h-3.5 w-3.5 text-blue-600" />
                              <span>Plain-English Interpretation</span>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-700">
                              {expText || "Explanation pending generation. Click 'Generate AI Explanations' above."}
                            </p>
                          </div>

                          <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-600 space-y-1 border border-slate-200 no-print">
                            <p className="font-semibold text-slate-800 flex items-center gap-1">
                              <HelpCircle className="h-3 w-3 text-slate-500" />
                              <span>Common Fluctuation Factors:</span>
                            </p>
                            <p>Values can be influenced by recent hydration, meals, physical exertion, time of day, and laboratory machine calibrations.</p>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <Card className="border-dashed border-slate-300 bg-slate-50/80 p-8 text-center">
                  <p className="text-xs text-slate-600">
                    Click <strong>Generate Plain-English AI Explanations</strong> above to retrieve easy-to-understand breakdowns for all test results.
                  </p>
                </Card>
              )}
            </div>

            {/* Post-Processing Feedback Card — User can submit or skip */}
            {!feedbackDismissed && (
              <Card className="no-print border border-teal-200/90 bg-gradient-to-r from-teal-50/70 via-white to-sky-50/50 p-5 shadow-sm transition-all rounded-xl">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shrink-0 shadow-xs">
                      <MessageSquare className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">
                          How was your report interpretation?
                        </h4>
                        <Badge variant="outline" className="text-[10px] bg-teal-100/60 border-teal-300 text-teal-800 font-semibold">
                          Optional
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        Was the extraction accurate and easy to understand? You can leave feedback to help our medical AI improve, or skip this step.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFeedbackDismissed(true)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Skip for now
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setIsFeedbackOpen(true)}
                      className="text-xs bg-teal-600 hover:bg-teal-700 text-white font-semibold shadow-xs cursor-pointer"
                    >
                      Give Feedback
                      <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {/* Doctor Checklist Section */}
            {showChecklist && (
              <Card className="border-blue-300 bg-blue-50/50 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-blue-200">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-5 w-5 text-blue-700" />
                    <div>
                      <CardTitle className="text-sm font-bold text-slate-900">
                        Doctor Discussion Checklist
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-600">
                        Printable questions tailored to your flagged test biomarkers
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.print()}
                      className="text-xs border-slate-300 bg-white font-semibold"
                    >
                      <Printer className="mr-1.5 h-3.5 w-3.5" /> Print Checklist
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsFeedbackOpen(true)}
                      className="text-xs text-slate-600 hover:text-slate-900"
                    >
                      <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Feedback
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 pt-4">
                  {checklist.length === 0 ? (
                    <p className="text-xs text-slate-500">No specific flags found requiring special follow-up.</p>
                  ) : (
                    checklist.map((q) => (
                      <div
                        key={q.id}
                        onClick={() => toggleChecklistItem(q.id)}
                        className="flex items-start gap-3 rounded-lg border border-slate-300 bg-white p-3 cursor-pointer hover:bg-slate-50 transition-colors shadow-xs"
                      >
                        <input
                          type="checkbox"
                          checked={q.checked}
                          onChange={() => { }}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <span className={`text-xs ${q.checked ? "line-through text-slate-400" : "text-slate-800 font-medium"}`}>
                          {q.text}
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Clinical Disclaimer */}
        <DisclaimerBanner />

        {/* ── USER FEEDBACK MODAL ─────────────────────────────────────── */}
        <Dialog open={isFeedbackOpen} onOpenChange={setIsFeedbackOpen}>
          <DialogContent className="max-w-md no-print">
            <DialogHeader>
              <DialogTitle className="text-base text-slate-900">
                Submit Report Feedback
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Help us improve extraction accuracy and plain-English medical translation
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
                    <option value="clinical_accuracy">🔬 Biomarker / Range Extraction Accuracy</option>
                    <option value="explanation_clarity">💡 AI Explanation Clarity & Tone</option>
                    <option value="missing_biomarker">🧪 Missing Biomarker in Catalog</option>
                    <option value="checklist_feedback">📋 Doctor Discussion Checklist</option>
                    <option value="general">💬 General Application Feedback</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Message / Observation</label>
                  <textarea
                    rows={4}
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Describe any extraction discrepancies or thoughts on the AI interpretation..."
                    required
                    className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                </div>

                <DialogFooter className="gap-2 sm:justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsFeedbackOpen(false);
                      setFeedbackDismissed(true);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Skip for now
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsFeedbackOpen(false)}
                      className="text-xs cursor-pointer"
                    >
                      Close
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className="text-xs bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer shadow-xs"
                    >
                      Submit Feedback
                    </Button>
                  </div>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}

function UploadPageWithSearchParams() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("type");

  return <UploadPageContent key={categoryParam || "blood"} categoryParam={categoryParam} />;
}

export default function UploadPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8 text-sm text-slate-600">Loading report workspace…</main>}>
      <UploadPageWithSearchParams />
    </Suspense>
  );
}
