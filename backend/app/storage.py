"""
Report Storage Service.
Manages report lifecycle: upload, extracted rows, confirmation, results, and deletion.
Maintains in-memory repository with optional Supabase database synchronization.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from app.schemas import AnalysisRow, FlaggedRow, Flag

logger = logging.getLogger(__name__)


class ReportRecord:
    def __init__(
        self,
        report_id: str,
        user_id: str,
        filename: str,
        file_type: str,
        file_bytes: Optional[bytes] = None,
    ):
        self.report_id = report_id
        self.user_id = user_id
        self.filename = filename
        self.file_type = file_type
        self.file_bytes: Optional[bytes] = file_bytes
        self.status = "uploaded"  # uploaded, needs_review, completed, failed, deleted
        self.extracted_rows: List[Dict[str, Any]] = []
        self.results: List[Dict[str, Any]] = []
        self.explanations: Dict[str, str] = {}
        self.created_at = datetime.now(timezone.utc).isoformat()
        self.confirmed_at: Optional[str] = None
        self.deleted_at: Optional[str] = None

    def delete_source_file(self) -> None:
        """Enforces private storage deletion once confirmed or requested."""
        self.file_bytes = None


class ReportStorage:
    def __init__(self):
        self._reports: Dict[str, ReportRecord] = {}

    def _save_to_supabase(self, record: ReportRecord):
        """Asynchronously writes/updates report record into Supabase PostgreSQL."""
        try:
            from app.database import get_supabase
            sb = get_supabase()
            sb.table("reports").upsert({
                "id": record.report_id,
                "user_id": record.user_id,
                "filename": record.filename,
                "file_type": record.file_type,
                "status": record.status,
                "extracted_rows": record.extracted_rows or [],
                "results": record.results or [],
                "explanations": record.explanations or {},
                "created_at": record.created_at,
                "confirmed_at": record.confirmed_at,
                "deleted_at": record.deleted_at,
            }).execute()
        except Exception as e:
            logger.debug(f"[STORAGE] Supabase reports sync skipped: {e}")

    def update_report(self, record: ReportRecord):
        """Updates in-memory record and persists to Supabase."""
        self._reports[record.report_id] = record
        self._save_to_supabase(record)

    def create_report(
        self, user_id: str, filename: str, file_type: str, file_bytes: bytes
    ) -> ReportRecord:
        report_id = str(uuid.uuid4())
        record = ReportRecord(
            report_id=report_id,
            user_id=user_id,
            filename=filename,
            file_type=file_type,
            file_bytes=file_bytes,
        )
        self._reports[report_id] = record
        self._save_to_supabase(record)
        return record

    def get_report(self, report_id: str, user_id: Optional[str] = None, is_admin: bool = False) -> Optional[ReportRecord]:
        rec = self._reports.get(report_id)
        if not rec:
            # Fallback check Supabase
            try:
                from app.database import get_supabase
                sb = get_supabase()
                res = sb.table("reports").select("*").eq("id", report_id).execute()
                if res.data and len(res.data) > 0:
                    row = res.data[0]
                    rec = ReportRecord(
                        report_id=row["id"],
                        user_id=row["user_id"],
                        filename=row["filename"],
                        file_type=row.get("file_type", "application/pdf"),
                        file_bytes=None,
                    )
                    rec.status = row.get("status", "completed")
                    rec.extracted_rows = row.get("extracted_rows") or []
                    rec.results = row.get("results") or []
                    rec.explanations = row.get("explanations") or {}
                    rec.created_at = row.get("created_at") or datetime.now(timezone.utc).isoformat()
                    rec.confirmed_at = row.get("confirmed_at")
                    rec.deleted_at = row.get("deleted_at")
                    self._reports[rec.report_id] = rec
            except Exception:
                pass

        if not rec:
            return None
        # Admins can view even soft-deleted records for clinical audit
        if not is_admin and rec.status == "deleted":
            return None
        if user_id and not is_admin and rec.user_id != user_id:
            return None
        return rec

    def list_reports(self, user_id: str) -> List[ReportRecord]:
        # Sync any newly seeded reports from Supabase
        try:
            from app.database import get_supabase
            sb = get_supabase()
            res = sb.table("reports").select("*").eq("user_id", user_id).neq("status", "deleted").execute()
            for row in (res.data or []):
                if row["id"] not in self._reports:
                    r = ReportRecord(
                        report_id=row["id"],
                        user_id=row["user_id"],
                        filename=row["filename"],
                        file_type=row.get("file_type", "application/pdf"),
                    )
                    r.status = row.get("status", "completed")
                    r.extracted_rows = row.get("extracted_rows") or []
                    r.results = row.get("results") or []
                    r.explanations = row.get("explanations") or {}
                    r.created_at = row.get("created_at") or datetime.now(timezone.utc).isoformat()
                    self._reports[r.report_id] = r
        except Exception:
            pass

        return [
            r for r in self._reports.values()
            if r.user_id == user_id and r.status != "deleted"
        ]

    def list_all_reports(self, include_deleted: bool = True) -> List[ReportRecord]:
        try:
            from app.database import get_supabase
            sb = get_supabase()
            res = sb.table("reports").select("*").execute()
            for row in (res.data or []):
                if row["id"] not in self._reports:
                    r = ReportRecord(
                        report_id=row["id"],
                        user_id=row["user_id"],
                        filename=row["filename"],
                        file_type=row.get("file_type", "application/pdf"),
                    )
                    r.status = row.get("status", "completed")
                    r.extracted_rows = row.get("extracted_rows") or []
                    r.results = row.get("results") or []
                    r.explanations = row.get("explanations") or {}
                    r.created_at = row.get("created_at") or datetime.now(timezone.utc).isoformat()
                    r.deleted_at = row.get("deleted_at")
                    self._reports[r.report_id] = r
        except Exception:
            pass

        if include_deleted:
            return list(self._reports.values())
        return [
            r for r in self._reports.values()
            if r.status != "deleted"
        ]

    def delete_report(self, report_id: str, user_id: str) -> bool:
        rec = self.get_report(report_id, user_id=user_id, is_admin=False)
        if not rec:
            return False
        rec.status = "deleted"
        rec.deleted_at = datetime.now(timezone.utc).isoformat()
        rec.delete_source_file()
        self._save_to_supabase(rec)
        return True

    def get_metrics(self) -> Dict[str, int]:
        total = len(self._reports)
        active = sum(1 for r in self._reports.values() if r.status != "deleted")
        completed = sum(1 for r in self._reports.values() if r.status == "completed")
        return {
            "total_reports": total,
            "active_reports": active,
            "completed_reports": completed,
        }


# Global storage instance
storage = ReportStorage()
