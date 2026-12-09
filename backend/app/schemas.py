"""
Pydantic request/response schemas for all API endpoints.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator


# ── Enums ─────────────────────────────────────────────────────────────────────

class Flag(str, Enum):
    low = "low"
    normal = "normal"
    high = "high"
    unknown = "unknown"


class OverallStatus(str, Enum):
    normal = "normal"
    monitor = "monitor"
    elevated = "elevated"
    critical = "critical"


class ReportStatus(str, Enum):
    uploaded = "uploaded"
    extracted = "extracted"
    confirmed = "confirmed"
    failed = "failed"
    deleted = "deleted"


class UserRole(str, Enum):
    user = "user"
    admin = "admin"


# ── Analysis (public endpoint) ─────────────────────────────────────────────────

class AnalysisRow(BaseModel):
    """One row of test data from the lab report."""
    name: str = Field(..., description="Test name as printed on the report")
    value: str = Field(..., description="Numeric value as a string")
    unit: str = Field(default="", description="Unit of measurement")
    reference_range: str = Field(default="", description="Range printed on the report")

    @field_validator("name", "value")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Field cannot be empty")
        return v.strip()


class FlaggedRow(BaseModel):
    """One test row after rule-engine processing."""
    name: str
    canonical_name: str | None = None
    biomarker_id: str | None = None
    value: str
    value_num: float | None = None
    unit: str
    reference_range: str
    ref_low: float | None = None
    ref_high: float | None = None
    flag: Flag
    match_score: float = 0.0


class AnalysisSummary(BaseModel):
    total: int
    normal: int
    low: int
    high: int
    unknown: int


class AnalyzeRequest(BaseModel):
    rows: list[AnalysisRow] = Field(..., min_length=1, max_length=100)
    patient_context: dict[str, Any] | None = None


class AnalyzeResponse(BaseModel):
    results: list[FlaggedRow]
    summary: AnalysisSummary
    disclaimer: str = (
        "This analysis is for educational purposes only and is not a substitute "
        "for professional medical advice. Always consult your healthcare provider."
    )


# ── Auth ──────────────────────────────────────────────────────────────────────

class UserProfile(BaseModel):
    id: str
    email: str
    role: UserRole
    consent_accepted_at: datetime | None = None
    created_at: datetime


class MeResponse(BaseModel):
    user: UserProfile


class ConsentRequest(BaseModel):
    accepted: bool

    @field_validator("accepted")
    @classmethod
    def must_accept(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Consent must be accepted to use this service")
        return v


class ClerkSyncRequest(BaseModel):
    clerk_id: str
    email: str
    name: str | None = None


# ── Reports ───────────────────────────────────────────────────────────────────

class ReportRow(BaseModel):
    """A single extracted/corrected row."""
    raw_name: str
    value_text: str
    unit: str = ""
    ref_low: float | None = None
    ref_high: float | None = None
    range_text: str = ""


class UploadResponse(BaseModel):
    report_id: str
    status: ReportStatus
    extracted_rows: list[ReportRow]
    image_url: str | None = None
    message: str


class ConfirmRowsRequest(BaseModel):
    rows: list[ReportRow] = Field(..., min_length=1, max_length=100)


class ExplanationItem(BaseModel):
    result_id: str
    biomarker_name: str
    flag: Flag
    value: str
    unit: str
    text: str
    source_links: list[str] = []
    used_template: bool = False


class ResultItem(BaseModel):
    id: str
    raw_name: str
    canonical_name: str | None
    value_text: str
    value_num: float | None
    unit: str
    range_text: str
    flag: Flag
    explanation: ExplanationItem | None = None


class ReportDetail(BaseModel):
    id: str
    report_type: str
    category: str = "other"
    status: ReportStatus
    overall_status: OverallStatus
    results: list[ResultItem]
    disclaimer: str = (
        "This analysis is for educational purposes only and is not a substitute "
        "for professional medical advice. Always consult your healthcare provider."
    )
    created_at: datetime
    confirmed_at: datetime | None = None


class ReportListItem(BaseModel):
    id: str
    report_type: str
    category: str = "other"
    filename: str | None = None
    user_id: str | None = None
    status: ReportStatus
    overall_status: OverallStatus
    created_at: datetime
    result_count: int = 0
    flagged_count: int = 0


class ReportListResponse(BaseModel):
    reports: list[ReportListItem]
    total: int
    page: int
    pages: int


class BatchDeleteRequest(BaseModel):
    report_ids: list[str] = Field(..., min_length=1, max_length=50)


class BatchDeleteResponse(BaseModel):
    deleted_ids: list[str]
    skipped_ids: list[str] = []
    deleted_count: int
    message: str


# ── Checklist ─────────────────────────────────────────────────────────────────

class QuestionItem(BaseModel):
    id: str
    text: str
    priority: int
    ticked: bool = False


class ChecklistResponse(BaseModel):
    report_id: str
    questions: list[QuestionItem]
    pdf_url: str | None = None


# ── Admin ─────────────────────────────────────────────────────────────────────

class AdminStats(BaseModel):
    total_reports: int
    reports_today: int
    extraction_failures: int
    top_biomarkers: list[dict[str, Any]]
    active_reports: int = 0
    deleted_reports: int = 0
    total_biomarkers_evaluated: int = 0
    flagged_biomarkers: int = 0
    category_breakdown: list[dict[str, Any]] = []
    status_breakdown: dict[str, int] = {}
    daily_activity: list[dict[str, Any]] = []


class BiomarkerCreate(BaseModel):
    name: str
    category: str
    unit: str = ""
    description: str
    source_url: str = ""
    aliases: list[str] = []


class BiomarkerUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    unit: str | None = None
    description: str | None = None
    source_url: str | None = None
    aliases: list[str] | None = None


# ── Error format (used by all endpoints) ─────────────────────────────────────

class ErrorResponse(BaseModel):
    code: str
    message: str
