"""
Reports router — complete implementation for upload, verification, confirmation,
deterministic range comparison, educational explanations, checklist, and deletion.
"""

from __future__ import annotations

import asyncio
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)

from app.auth import get_current_user
from app.config import settings
from app.explainer.gemini_explainer import generate_explanations_batch
from app.extractor import extract_report
from app.normalizer import normalize
from app.rate_limit import limiter
from app.rules import flag_value
from app.schemas import (
    BatchDeleteRequest,
    BatchDeleteResponse,
    ChecklistResponse,
    ConfirmRowsRequest,
    ExplanationItem,
    Flag,
    OverallStatus,
    QuestionItem,
    ReportDetail,
    ReportListItem,
    ReportListResponse,
    ReportRow,
    ReportStatus,
    ResultItem,
    UploadResponse,
    UserProfile,
    UserRole,
)
from app.storage import is_serverless_runtime, storage

router = APIRouter(prefix="/reports")


async def _persist_report(background_tasks: BackgroundTasks, record) -> None:
    """Persist synchronously on serverless runtimes (where background tasks may freeze) or in background."""
    if is_serverless_runtime():
        await asyncio.to_thread(storage.sync_report_to_db, record)
    else:
        background_tasks.add_task(storage.sync_report_to_db, record)

REPORT_CATEGORIES = {
    "blood", "cbc", "urine", "urinalysis", "metabolic", "lipid", "liver", "thyroid",
    "kidney", "electrolytes", "cardiac", "coagulation", "auto", "general",
}
REPORT_CATEGORY_TYPES = {
    "blood": "Complete Blood Count",
    "urine": "Urinalysis",
    "metabolic": "Metabolic Panel",
    "lipid": "Lipid Profile",
    "liver": "Liver Function Panel",
    "thyroid": "Thyroid Panel",
    "kidney": "Kidney Panel",
    "electrolytes": "Electrolyte Panel",
    "cardiac": "Cardiac Panel",
    "coagulation": "Coagulation Panel",
    "other": "Laboratory Report",
}


def detect_report_category(rows: list[dict] | None) -> str:
    """Classify confirmed test names so report history can filter by panel."""
    if not rows:
        return "other"

    names = " ".join(
        (row.get("raw_name") or row.get("name") or row.get("canonical_name") or "").lower()
        for row in rows
    )

    def has_any(*terms: str) -> bool:
        return any(
            re.search(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", names)
            for term in terms
        )

    if has_any("urine", "urinalysis", "specific gravity", "ketone", "urobilinogen", "nitrite", "leukocyte esterase"):
        return "urine"
    if has_any("cholesterol", "triglyceride", "lipid", "hdl", "ldl", "vldl"):
        return "lipid"
    if has_any("sgpt", "sgot", "alt", "ast", "bilirubin", "alkaline phosphatase", "liver"):
        return "liver"
    if has_any("thyroid", "tsh", "free t3", "free t4", "total t3", "total t4"):
        return "thyroid"
    if has_any("troponin", "ctni", "bnp", "pro-bnp", "nt-probnp", "ck-mb", "cardiac"):
        return "cardiac"
    if has_any("d-dimer", "ddimer", "fibrinogen", "coagulation", "prothrombin", "inr", "aptt"):
        return "coagulation"

    renal_markers = sum(has_any(term) for term in ("creatinine", "egfr", "renal", "uric acid", "blood urea", "bun", "urea"))
    has_metabolic_markers = has_any("glucose", "hba1c", "metabolic", "fasting blood sugar")
    electrolyte_markers = sum(has_any(term) for term in ("sodium", "potassium", "chloride", "bicarbonate"))
    if has_metabolic_markers:
        return "metabolic"
    if electrolyte_markers >= 2:
        return "electrolytes"
    if renal_markers >= 2:
        return "kidney"
    if has_any("hemoglobin", "haemoglobin", "hematocrit", "red blood cell", "rbc", "white blood cell", "wbc", "platelet", "cbc"):
        return "blood"
    return "other"


def report_type_for_category(category: str) -> str:
    base = REPORT_CATEGORY_TYPES.get(category, REPORT_CATEGORY_TYPES["other"])
    return f"{base} (Blood)" if category not in ("urine", "other") else base


def detect_report_type(rows: list[dict] | None) -> str:
    """Intelligently detects specimen and clinical panel type from extracted biomarkers."""
    category = detect_report_category(rows)
    if category != "other":
        return report_type_for_category(category)
    if not rows:
        return REPORT_CATEGORY_TYPES["other"]

    names = " ".join(
        (r.get("raw_name") or r.get("canonical_name") or "").lower() for r in rows
    )

    # 1. Routine Urinalysis (Urine)
    urine_keywords = [
        "urine", "specific gravity", "sp. gr.", "ketone", "urobilinogen",
        "nitrite", "leukocyte esterase", "casts", "epithelial", "urinalysis"
    ]
    if any(k in names for k in urine_keywords):
        return "Routine Urinalysis (Urine)"

    # 2. Lipid Profile (Blood)
    lipid_keywords = ["lipid", "cholesterol", "triglyceride", "hdl", "ldl", "vldl"]
    if any(k in names for k in lipid_keywords):
        return "Lipid Profile (Blood)"

    # 3. Liver Function Panel (Blood)
    liver_keywords = ["sgpt", "sgot", "alt", "ast", "bilirubin", "alkaline phosphatase", "alp"]
    if any(k in names for k in liver_keywords):
        return "Liver Function Panel (Blood)"

    # 4. Thyroid Hormone Panel (Blood)
    thyroid_keywords = ["tsh", "free t3", "free t4", "total t3", "thyroid"]
    if any(k in names for k in thyroid_keywords):
        return "Thyroid Hormone Panel (Blood)"

    # 5. Cardiac Panel (Blood)
    cardiac_keywords = ["troponin", "ctni", "bnp", "pro-bnp", "nt-probnp", "myoglobin", "ck-mb", "cardiac"]
    if any(k in names for k in cardiac_keywords):
        return "Cardiac Panel (Blood)"

    # 6. Coagulation / Thrombosis (Blood)
    coagulation_keywords = ["d-dimer", "ddimer", "fdp", "pt", "inr", "aptt", "fibrinogen", "coagulation"]
    if any(k in names for k in coagulation_keywords):
        return "Coagulation Panel (Blood)"

    # 7. Metabolic / Renal (Blood)
    metabolic_keywords = ["creatinine", "bun", "egfr", "urea", "glucose", "hba1c", "calcium", "metabolic"]
    if any(k in names for k in metabolic_keywords):
        return "Comprehensive Metabolic Panel (Blood)"

    # Default to CBC (Blood)
    return "Complete Blood Count (Blood)"


_EXT_MIME_MAP = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _sniff_mime_type(file_bytes: bytes) -> str | None:
    """Inspect binary file magic bytes rather than trusting extension or HTTP header."""
    if b"%PDF-" in file_bytes[:1024]:
        return "application/pdf"
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
        return "image/webp"
    return None


def _validate_upload_file(filename: str, content_type: str, file_bytes: bytes) -> tuple[str, str]:
    """Sanitize filename, validate size/empty bounds, and enforce binary magic-byte checks."""
    clean_name = Path(filename or "uploaded_report.pdf").name.replace("\x00", "").strip()
    if not clean_name or clean_name in (".", ".."):
        clean_name = "uploaded_report.pdf"

    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"code": "EMPTY_FILE", "message": "Uploaded file is empty."},
        )

    if len(file_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={"code": "FILE_TOO_LARGE", "message": f"Maximum file size is {settings.max_upload_mb} MB."},
        )

    sniffed_mime = _sniff_mime_type(file_bytes)
    if sniffed_mime is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={
                "code": "INVALID_FILE_TYPE",
                "message": "Unrecognized or unsupported file signature. Only valid PDF, JPEG, PNG, and WebP files are accepted.",
            },
        )

    ext = Path(clean_name).suffix.lower()
    if ext and ext not in _EXT_MIME_MAP:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={"code": "INVALID_FILE_TYPE", "message": "Only PDF, JPEG, PNG, and WebP extensions are allowed."},
        )
    if ext and _EXT_MIME_MAP[ext] != sniffed_mime:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={
                "code": "FILE_SIGNATURE_MISMATCH",
                "message": "File contents do not match the declared file extension.",
            },
        )

    return clean_name, sniffed_mime


# ── POST /api/v1/reports — Upload report ────────────────────────────────────────
@router.post(
    "",
    summary="Upload a lab report",
    response_model=UploadResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("30/minute")
async def upload_report(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    category: str = Form("blood"),
    user: UserProfile = Depends(get_current_user),
) -> UploadResponse:
    category = category.strip().lower()
    if category == "cbc":
        category = "blood"
    elif category == "urinalysis":
        category = "urine"
    if category not in REPORT_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CATEGORY", "message": "Choose a supported report category."},
        )

    file_bytes = await file.read()
    filename, verified_mime = _validate_upload_file(
        file.filename or "unknown.pdf",
        file.content_type or "application/octet-stream",
        file_bytes,
    )

    # Create report in memory first, then persist to Supabase via BackgroundTasks after extraction
    record = storage.create_report(
        user_id=user.id,
        filename=filename,
        file_type=verified_mime,
        file_bytes=file_bytes,
        report_category=category,
        sync_db=False,
    )

    # Perform candidate extraction using verified MIME type
    extracted = await asyncio.to_thread(extract_report, file_bytes, filename, verified_mime)
    record.extracted_rows = extracted
    record.status = "extracted" if extracted else "needs_review"
    if category in ("auto", "general") and extracted:
        detected = detect_report_category(extracted)
        if detected != "other":
            record.report_category = detected
    storage.update_report(record, sync_db=False)
    await _persist_report(background_tasks, record)

    # Format into ReportRow schema
    report_rows = [
        ReportRow(
            raw_name=r["name"],
            value_text=r["value"],
            unit=r.get("unit", ""),
            range_text=r.get("reference_range", ""),
        )
        for r in extracted
    ]

    return UploadResponse(
        report_id=record.report_id,
        status=ReportStatus.extracted if extracted else ReportStatus.uploaded,
        extracted_rows=report_rows,
        image_url=None,
        message=f"Report processed. {len(report_rows)} candidate tests extracted for review.",
    )


# ── GET /api/v1/reports — List current user's reports ───────────────────────────
@router.get(
    "",
    summary="List reports (personal or shared clinical portal)",
    response_model=ReportListResponse,
)
async def list_reports(
    scope: str = "my",
    user: UserProfile = Depends(get_current_user),
) -> ReportListResponse:
    # Only authenticated admin can access all user reports (including deleted ones)
    if scope == "all" and user.role == UserRole.admin:
        reports_list = await asyncio.to_thread(storage.list_all_reports, True)
    else:
        reports_list = await asyncio.to_thread(storage.list_reports, user.id)

    items = []
    for r in reports_list:
        status_val = (
            ReportStatus.deleted
            if r.status == "deleted"
            else (ReportStatus.confirmed if r.status == "completed" else ReportStatus.uploaded)
        )
        report_rows = r.results or r.extracted_rows
        detected_category = detect_report_category(report_rows)
        category = detected_category if detected_category != "other" else r.report_category
        detected_type = report_type_for_category(category)
        flagged_num = sum(1 for res in (r.results or []) if res.get("flag") in ("high", "low"))
        total_bio_num = len(r.results) if r.results else len(r.extracted_rows)
        items.append(
            ReportListItem(
                id=r.report_id,
                filename=r.filename,
                user_id=r.user_id,
                report_type=detected_type,
                category=category,
                status=status_val,
                overall_status=OverallStatus.monitor if flagged_num > 0 else OverallStatus.normal,
                created_at=datetime.fromisoformat(r.created_at),
                result_count=total_bio_num,
                flagged_count=flagged_num,
            )
        )
    return ReportListResponse(
        reports=items,
        total=len(items),
        page=1,
        pages=1,
    )


# ── POST /api/v1/reports/batch-delete — Bulk delete user-owned reports ────────
@router.post(
    "/batch-delete",
    summary="Batch delete multiple reports",
    response_model=BatchDeleteResponse,
    status_code=status.HTTP_200_OK,
)
async def batch_delete_reports(
    payload: BatchDeleteRequest,
    background_tasks: BackgroundTasks,
    user: UserProfile = Depends(get_current_user),
) -> BatchDeleteResponse:
    is_admin = user.role == UserRole.admin
    deleted_ids, skipped_ids, deleted_records = storage.delete_reports_batch(
        payload.report_ids,
        user_id=user.id,
        is_admin=is_admin,
        sync_db=False,
    )
    for rec in deleted_records:
        await _persist_report(background_tasks, rec)

    return BatchDeleteResponse(
        deleted_ids=deleted_ids,
        skipped_ids=skipped_ids,
        deleted_count=len(deleted_ids),
        message=f"Deleted {len(deleted_ids)} report(s).",
    )


# ── GET /api/v1/reports/{id} — Get report details ──────────────────────────────
@router.get(
    "/{report_id}",
    summary="Get report details and results",
    response_model=ReportDetail,
)
async def get_report(
    report_id: str,
    user: UserProfile = Depends(get_current_user),
) -> ReportDetail:
    is_admin = user.role == UserRole.admin
    record = storage.get_report(report_id, user_id=user.id, is_admin=is_admin)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "REPORT_NOT_FOUND", "message": "Report not found."},
        )

    results_items: list[ResultItem] = []
    for r in record.results:
        exp = None
        if r.get("explanation"):
            exp = ExplanationItem(
                result_id=r["id"],
                biomarker_name=r["raw_name"],
                flag=Flag(r["flag"]),
                value=r["value_text"],
                unit=r["unit"],
                text=r["explanation"],
                source_links=[],
                used_template=False,
            )
        results_items.append(
            ResultItem(
                id=r["id"],
                raw_name=r["raw_name"],
                canonical_name=r.get("canonical_name"),
                value_text=r["value_text"],
                value_num=r.get("value_num"),
                unit=r.get("unit", ""),
                range_text=r.get("range_text", ""),
                flag=Flag(r["flag"]),
                explanation=exp,
            )
        )

    has_elevated = any(r["flag"] in ("high", "low") for r in record.results)
    overall = OverallStatus.monitor if has_elevated else OverallStatus.normal
    detected_category = detect_report_category(record.results or record.extracted_rows)
    category = detected_category if detected_category != "other" else record.report_category
    detected_type = report_type_for_category(category)

    return ReportDetail(
        id=record.report_id,
        report_type=detected_type,
        category=category,
        status=ReportStatus.confirmed if record.status == "completed" else ReportStatus.extracted,
        overall_status=overall,
        results=results_items,
        created_at=datetime.fromisoformat(record.created_at),
        confirmed_at=datetime.fromisoformat(record.confirmed_at) if record.confirmed_at else None,
    )


# ── PUT /api/v1/reports/{id}/rows — Confirm rows & run rules ───────────────────
@router.put(
    "/{report_id}/rows",
    summary="Confirm candidate rows and compute deterministic flags",
    response_model=ReportDetail,
)
async def confirm_rows(
    report_id: str,
    payload: ConfirmRowsRequest,
    background_tasks: BackgroundTasks,
    user: UserProfile = Depends(get_current_user),
) -> ReportDetail:
    is_admin = user.role == UserRole.admin
    record = storage.get_report(report_id, user_id=user.id, is_admin=is_admin)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "REPORT_NOT_FOUND", "message": "Report not found or access denied."},
        )

    processed_results: list[dict] = []
    for row in payload.rows:
        # Match canonical biomarker
        match = normalize(row.raw_name)
        canonical = match.biomarker.name if match.biomarker else None
        bio_id = match.biomarker.id if match.biomarker else None
        bio_desc = match.biomarker.description if match.biomarker else ""

        # Deterministic range comparison
        flag, val_num, ref_low, ref_high = flag_value(row.value_text, row.range_text)

        result_id = str(uuid.uuid4())
        processed_results.append({
            "id": result_id,
            "raw_name": row.raw_name,
            "canonical_name": canonical,
            "biomarker_id": bio_id,
            "biomarker_description": bio_desc,
            "value_text": row.value_text,
            "value_num": val_num,
            "unit": row.unit,
            "range_text": row.range_text,
            "ref_low": ref_low,
            "ref_high": ref_high,
            "flag": flag.value,
            "explanation": None,
        })

    record.results = processed_results
    detected_category = detect_report_category(processed_results)
    if detected_category != "other":
        record.report_category = detected_category
    record.status = "completed"
    record.confirmed_at = datetime.now(UTC).isoformat()
    # Delete uploaded source file now that confirmation is complete
    record.delete_source_file()
    storage.update_report(record, sync_db=False)
    await _persist_report(background_tasks, record)

    return await get_report(report_id=report_id, user=user)


# ── POST /api/v1/reports/{id}/explain — Generate plain-English explanation ──────
@router.post(
    "/{report_id}/explain",
    summary="Generate plain-English educational explanations",
    response_model=ReportDetail,
)
async def generate_report_explanations(
    report_id: str,
    background_tasks: BackgroundTasks,
    user: UserProfile = Depends(get_current_user),
) -> ReportDetail:
    is_admin = user.role == UserRole.admin
    record = storage.get_report(report_id, user_id=user.id, is_admin=is_admin)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "REPORT_NOT_FOUND", "message": "Report not found."},
        )

    await generate_explanations_batch(record.results)

    storage.update_report(record, sync_db=False)
    await _persist_report(background_tasks, record)
    return await get_report(report_id=report_id, user=user)


# ── GET /api/v1/reports/{id}/checklist — Doctor discussion questions ───────────
@router.get(
    "/{report_id}/checklist",
    summary="Generate prioritized questions for doctor consultation",
    response_model=ChecklistResponse,
)
async def get_report_checklist(
    report_id: str,
    user: UserProfile = Depends(get_current_user),
) -> ChecklistResponse:
    is_admin = user.role == UserRole.admin
    record = storage.get_report(report_id, user_id=user.id, is_admin=is_admin)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "REPORT_NOT_FOUND", "message": "Report not found."},
        )

    questions: list[QuestionItem] = []
    priority = 1

    # Add questions for out-of-range findings
    for r in record.results:
        if r["flag"] in ("high", "low"):
            name = r.get("canonical_name") or r["raw_name"]
            questions.append(
                QuestionItem(
                    id=str(uuid.uuid4()),
                    text=f"My {name} showed {r['value_text']} {r['unit']} ({r['flag']} compared to printed range {r['range_text']}). Could lifestyle factors or repeat testing be recommended?",
                    priority=priority,
                )
            )
            priority += 1

    # Standard clinical questions
    questions.append(
        QuestionItem(
            id=str(uuid.uuid4()),
            text="Are there any medications or supplements I should be mindful of before a follow-up test?",
            priority=priority,
        )
    )
    questions.append(
        QuestionItem(
            id=str(uuid.uuid4()),
            text="When would you recommend scheduling a re-check for these biomarkers?",
            priority=priority + 1,
        )
    )

    return ChecklistResponse(
        report_id=record.report_id,
        questions=questions,
        pdf_url=None,
    )


# ── DELETE /api/v1/reports/{id} — Delete report and associated data ────────────
@router.delete(
    "/{report_id}",
    summary="Delete report and purge stored data",
    status_code=status.HTTP_200_OK,
)
async def delete_report(
    report_id: str,
    background_tasks: BackgroundTasks,
    user: UserProfile = Depends(get_current_user),
):
    is_admin = user.role == UserRole.admin
    deleted_record = storage.delete_report(report_id, user.id, is_admin=is_admin, sync_db=False)
    if not deleted_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "REPORT_NOT_FOUND", "message": "Report not found or access denied."},
        )
    await _persist_report(background_tasks, deleted_record)
    return {"message": "Report and associated records successfully deleted.", "report_id": report_id}
