import { API_URL } from './supabase';
import type { ReportDetail, ReportListResponse } from '@/types';

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Unable to connect to the MedReport Interpreter API server. Please ensure the backend is running on port 8001.");
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    const msg = error.detail?.message || error.message || error.detail || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  return response.json();
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface AuthConfig {
  signup_email_verification_required: boolean;
}

export async function getAuthConfig(): Promise<AuthConfig> {
  return apiFetch<AuthConfig>('/api/v1/auth/config');
}

export interface SendCodeResponse {
  message: string;
  email: string;
  expires_in_seconds: number;
}

export async function sendVerificationCode(email: string): Promise<SendCodeResponse> {
  return apiFetch<SendCodeResponse>('/api/v1/auth/send-code', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export interface PasswordResetResponse {
  message: string;
  expires_in_seconds: number;
}

export async function requestPasswordReset(email: string): Promise<PasswordResetResponse> {
  return apiFetch<PasswordResetResponse>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(email: string, code: string, newPassword: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, new_password: newPassword }),
  });
}

export async function registerUser(
  email: string,
  password: string,
  otpCode?: string,
  role: 'user' | 'admin' = 'user'
): Promise<AuthResponse> {
  const body: { email: string; password: string; role: 'user' | 'admin'; otp_code?: string } = {
    email,
    password,
    role,
  };
  if (otpCode) body.otp_code = otpCode;
  return apiFetch<AuthResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getCurrentUser(token: string): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/v1/me', {}, token);
}

export async function syncClerkUser(
  clerkId: string,
  email: string,
  name?: string,
  clerkToken?: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>(
    '/api/v1/auth/clerk-sync',
    {
      method: 'POST',
      body: JSON.stringify({ clerk_id: clerkId, email, name }),
    },
    clerkToken
  );
}

// ── Analyze (public) ──────────────────────────────────────────────────────────
export interface AnalysisRow {
  name: string;
  value: string;
  unit?: string;
  reference_range?: string;
}

export interface FlaggedRow {
  name: string;
  canonical_name: string | null;
  biomarker_id: string | null;
  value: string;
  value_num: number | null;
  unit: string;
  reference_range: string;
  ref_low: number | null;
  ref_high: number | null;
  flag: 'low' | 'normal' | 'high' | 'unknown';
  match_score: number;
  explanation?: string;
}

export interface AnalyzeResponse {
  results: FlaggedRow[];
  summary: { total: number; normal: number; low: number; high: number; unknown: number };
  disclaimer: string;
}

export async function analyzeRows(rows: AnalysisRow[], token?: string): Promise<AnalyzeResponse> {
  return apiFetch<AnalyzeResponse>('/api/v1/analyze', {
    method: 'POST',
    body: JSON.stringify({ rows }),
  }, token);
}

// ── Reports ───────────────────────────────────────────────────────────────────
export interface ExtractedReportRow {
  raw_name: string;
  value_text: string;
  unit: string;
  range_text: string;
}

export interface UploadResponse {
  report_id: string;
  status: string;
  extracted_rows: ExtractedReportRow[];
  message: string;
}

export async function uploadReport(file: File, token: string, category = 'blood'): Promise<UploadResponse> {
  const form = new FormData();
  form.append('file', file);
  form.append('category', category);

  const response = await fetch(`${API_URL}/api/v1/reports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const msg = error.detail?.message || error.message || 'Upload failed';
    throw new Error(msg);
  }

  return response.json();
}

export async function confirmReportRows<T = ReportDetail>(
  reportId: string,
  rows: ExtractedReportRow[],
  token: string
): Promise<T> {
  return apiFetch<T>(`/api/v1/reports/${reportId}/rows`, {
    method: 'PUT',
    body: JSON.stringify({ rows }),
  }, token);
}

export async function explainReport<T = ReportDetail>(reportId: string, token: string): Promise<T> {
  return apiFetch<T>(`/api/v1/reports/${reportId}/explain`, {
    method: 'POST',
  }, token);
}

export async function getReport<T = ReportDetail>(reportId: string, token: string): Promise<T> {
  return apiFetch<T>(`/api/v1/reports/${reportId}`, {}, token);
}

export async function listReports<T = ReportListResponse>(token: string, page = 1, scope: 'my' | 'all' = 'my'): Promise<T> {
  return apiFetch<T>(`/api/v1/reports?page=${page}&scope=${scope}`, {}, token);
}

export async function deleteReport<T = unknown>(reportId: string, token: string): Promise<T> {
  return apiFetch<T>(`/api/v1/reports/${reportId}`, { method: 'DELETE' }, token);
}

export interface BatchDeleteResponse {
  deleted_ids: string[];
  skipped_ids: string[];
  deleted_count: number;
  message: string;
}

export async function batchDeleteReports(
  reportIds: string[],
  token: string
): Promise<BatchDeleteResponse> {
  return apiFetch<BatchDeleteResponse>(
    '/api/v1/reports/batch-delete',
    {
      method: 'POST',
      body: JSON.stringify({ report_ids: reportIds }),
    },
    token
  );
}

export async function getChecklist<T = unknown>(reportId: string, token: string): Promise<T> {
  return apiFetch<T>(`/api/v1/reports/${reportId}/checklist`, {}, token);
}

export async function getAdminStats<T = unknown>(token: string): Promise<T> {
  return apiFetch<T>('/api/v1/admin/stats', {}, token);
}

export async function getAdminFeedback<T = unknown>(token: string): Promise<T> {
  return apiFetch<T>('/api/v1/admin/feedback', {}, token);
}

export interface BiomarkerItem {
  id: string;
  name: string;
  category: string;
  unit?: string;
  description?: string;
  source_url?: string;
  aliases: string[];
}

export async function getAdminBiomarkers(token: string): Promise<{ biomarkers: BiomarkerItem[]; total: number }> {
  return apiFetch<{ biomarkers: BiomarkerItem[]; total: number }>('/api/v1/admin/biomarkers', {}, token);
}

export async function createBiomarker(
  data: {
    name: string;
    category: string;
    unit?: string;
    description?: string;
    source_url?: string;
    aliases?: string[];
  },
  token: string
): Promise<{ message: string; biomarker: BiomarkerItem }> {
  return apiFetch<{ message: string; biomarker: BiomarkerItem }>('/api/v1/admin/biomarkers', {
    method: 'POST',
    body: JSON.stringify(data),
  }, token);
}

export async function updateBiomarker(
  biomarkerId: string,
  data: {
    name?: string;
    category?: string;
    unit?: string;
    description?: string;
    source_url?: string;
    aliases?: string[];
  },
  token: string
): Promise<{ message: string; biomarker: BiomarkerItem }> {
  return apiFetch<{ message: string; biomarker: BiomarkerItem }>(`/api/v1/admin/biomarkers/${biomarkerId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }, token);
}

export async function deleteBiomarker(
  biomarkerId: string,
  token: string
): Promise<{ message: string; biomarker_id: string }> {
  return apiFetch<{ message: string; biomarker_id: string }>(`/api/v1/admin/biomarkers/${biomarkerId}`, {
    method: 'DELETE',
  }, token);
}

export interface DynamicCategoryItem {
  id: string;
  category: string;
  label: string;
  icon: string;
}

export async function getReportCategories(): Promise<{ categories: DynamicCategoryItem[] }> {
  return apiFetch<{ categories: DynamicCategoryItem[] }>('/api/v1/categories');
}

export async function submitFeedback(category: string, message: string, token: string) {
  return apiFetch('/api/v1/admin/feedback', {
    method: 'POST',
    body: JSON.stringify({ category, message }),
  }, token);
}

export async function deleteFeedback(
  feedbackId: string,
  token: string
): Promise<{ message: string; feedback_id: string }> {
  return apiFetch<{ message: string; feedback_id: string }>(`/api/v1/admin/feedback/${feedbackId}`, {
    method: 'DELETE',
  }, token);
}

export async function deleteAccount(token: string) {
  return apiFetch('/api/v1/users/me', {
    method: 'DELETE',
  }, token);
}

export async function acceptConsent(token: string) {
  return apiFetch('/api/v1/auth/consent', {
    method: 'POST',
    body: JSON.stringify({ accepted: true }),
  }, token);
}

// ── Health ────────────────────────────────────────────────────────────────────
export async function checkHealth() {
  return apiFetch<{ status: string }>('/health');
}
