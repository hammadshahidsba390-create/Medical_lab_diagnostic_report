// MedReport Interpreter — Shared TypeScript Types
// All types matching the backend Pydantic schemas

// ── Enums ────────────────────────────────────────────────────────────────────

export type Flag = "low" | "normal" | "high" | "unknown";
export type OverallStatus = "normal" | "monitor" | "elevated" | "critical";
export type ReportStatus = "uploaded" | "needs_review" | "completed" | "failed" | "deleted";
export type UserRole = "user" | "admin";

// ── Auth ─────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  consent_accepted_at?: string | null;
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface MeResponse {
  user: UserProfile;
}

// ── Reports ──────────────────────────────────────────────────────────────────

export interface ReportRow {
  raw_name: string;
  value_text: string;
  unit: string;
  ref_low?: number | null;
  ref_high?: number | null;
  range_text: string;
}

export interface ResultItem {
  id: string;
  raw_name: string;
  canonical_name: string;
  value_text: string;
  value_num: number | null;
  unit: string;
  range_text: string;
  flag: Flag;
  explanation?: string;
}

export interface ReportDetail {
  id: string;
  report_type: string;
  category?: string;
  status: ReportStatus;
  overall_status: OverallStatus;
  results: ResultItem[];
  disclaimer: string;
  created_at: string;
  confirmed_at?: string | null;
}

export interface ReportListItem {
  id: string;
  filename?: string;
  user_id?: string;
  report_type: string;
  category?: string;
  status: ReportStatus;
  overall_status: OverallStatus;
  result_count?: number;
  flagged_count?: number;
  created_at: string;
}

export interface ReportListResponse {
  reports: ReportListItem[];
  total: number;
  page: number;
  has_more: boolean;
}

export interface UploadResponse {
  report_id: string;
  status: string;
  extracted_rows: ReportRow[];
  image_url?: string;
  message: string;
}

// ── Checklist ────────────────────────────────────────────────────────────────

export interface QuestionItem {
  id: string;
  text: string;
  priority: string;
  ticked: boolean;
}

export interface ChecklistResponse {
  report_id: string;
  questions: QuestionItem[];
  pdf_url?: string;
}

// ── Admin ────────────────────────────────────────────────────────────────────

export interface AdminStats {
  total_reports: number;
  reports_today: number;
  extraction_failures: number;
  top_biomarkers: Array<{ name: string; category?: string; count: number }>;
  active_reports?: number;
  deleted_reports?: number;
  total_biomarkers_evaluated?: number;
  flagged_biomarkers?: number;
  category_breakdown?: Record<string, number>;
  status_breakdown?: Record<string, number>;
  daily_activity?: Array<{ date: string; reports: number; flagged: number }>;
  feedback_count?: number;
}

export interface FeedbackItem {
  id: string;
  user_id: string;
  user_email?: string;
  category: string;
  message: string;
  created_at: string;
}

// ── Explanation ──────────────────────────────────────────────────────────────

export interface ExplanationItem {
  result_id: string;
  biomarker_name: string;
  flag: Flag;
  value: string;
  unit: string;
  text: string;
  source_links: string[];
  used_template: boolean;
}

