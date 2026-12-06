"""
Report Storage Service.
Manages report lifecycle: upload, extracted rows, confirmation, results, and deletion.
Maintains in-memory repository with optional Supabase database synchronization.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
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
        report_category: str = "other",
    ):
        self.report_id = report_id
        self.user_id = user_id
        self.filename = filename
        self.file_type = file_type
        self.report_category = report_category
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


_CUSTOM_BIOMARKERS_FILE = Path(__file__).parent / "data" / "custom_biomarkers.json"
_DELETED_BIOMARKERS_FILE = Path(__file__).parent / "data" / "deleted_biomarkers.json"


class ReportStorage:
    def __init__(self):
        self._reports: Dict[str, ReportRecord] = {}
        self._report_category_column_missing: bool = False

    # ------------------------------------------------------------
    # Biomarker persistence helpers (Supabase + Local fallback)
    # ------------------------------------------------------------
    def _read_custom_file(self) -> List[dict]:
        try:
            if _CUSTOM_BIOMARKERS_FILE.exists():
                with open(_CUSTOM_BIOMARKERS_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
        except Exception as e:
            logger.debug(f"[STORAGE] Failed to read custom biomarkers: {e}")
        return []

    def _write_custom_file(self, items: List[dict]):
        try:
            _CUSTOM_BIOMARKERS_FILE.parent.mkdir(parents=True, exist_ok=True)
            with open(_CUSTOM_BIOMARKERS_FILE, "w", encoding="utf-8") as f:
                json.dump(items, f, indent=2)
        except Exception as e:
            logger.error(f"[STORAGE] Failed to write custom biomarkers: {e}")

    def _read_deleted_biomarkers(self) -> set[str]:
        try:
            if _DELETED_BIOMARKERS_FILE.exists():
                with open(_DELETED_BIOMARKERS_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        return set(str(x) for x in data)
        except Exception as e:
            logger.debug(f"[STORAGE] Failed to read deleted biomarkers: {e}")
        return set()

    def _write_deleted_biomarkers(self, ids: set[str]):
        try:
            _DELETED_BIOMARKERS_FILE.parent.mkdir(parents=True, exist_ok=True)
            with open(_DELETED_BIOMARKERS_FILE, "w", encoding="utf-8") as f:
                json.dump(sorted(list(ids)), f, indent=2)
        except Exception as e:
            logger.error(f"[STORAGE] Failed to write deleted biomarkers: {e}")

    def get_deleted_biomarker_ids(self) -> set[str]:
        return self._read_deleted_biomarkers()

    def get_biomarkers(self) -> List[dict]:
        """Return all biomarker rows from Supabase and custom store, excluding deleted ones."""
        deleted_ids = self.get_deleted_biomarker_ids()
        records: Dict[str, dict] = {}
        # 1. Custom file fallback
        for b in self._read_custom_file():
            bid = str(b.get("id", ""))
            if bid and bid not in deleted_ids:
                records[bid] = b

        # 2. Supabase records (if available)
        try:
            from app.database import get_supabase
            sb = get_supabase()
            res = sb.table("biomarkers").select("*").execute()
            for b in (res.data or []):
                bid = str(b.get("id", ""))
                if bid and bid not in deleted_ids:
                    records[bid] = b
        except Exception as e:
            logger.debug(f"[STORAGE] Supabase biomarker fetch skipped: {e}")

        return list(records.values())

    def create_biomarker(self, biomarker: dict) -> dict:
        """Insert a new biomarker record. Persists to both Supabase and custom JSON."""
        bio = dict(biomarker)
        custom_items = self._read_custom_file()

        # Deduplicate by name if no id provided
        existing = next(
            (item for item in custom_items if (bio.get("id") and item.get("id") == bio.get("id")) or (item.get("name", "").lower() == bio.get("name", "").lower())),
            None,
        )
        if existing:
            bio["id"] = existing["id"]
        elif "id" not in bio or not bio["id"]:
            bio["id"] = str(uuid.uuid4())

        if isinstance(bio.get("aliases"), list):
            bio["aliases"] = bio["aliases"]

        # Resurrect if previously deleted
        deleted_ids = self._read_deleted_biomarkers()
        if bio["id"] in deleted_ids:
            deleted_ids.remove(bio["id"])
            self._write_deleted_biomarkers(deleted_ids)

        # Always save locally so it works even before Supabase SQL migration is run
        custom_items = [item for item in custom_items if item.get("id") != bio["id"]]
        custom_items.append(bio)
        self._write_custom_file(custom_items)

        # Sync to Supabase if table is ready
        try:
            from app.database import get_supabase
            sb = get_supabase()
            res = sb.table("biomarkers").upsert(bio).execute()
            if res.data:
                return res.data[0]
        except Exception as e:
            logger.info(f"[STORAGE] Supabase biomarker table not synced yet ({e}). Saved locally.")

        return bio

    def delete_biomarker(self, biomarker_id: str) -> bool:
        """Deletes a biomarker across storage (local custom, tombstone list, and Supabase)."""
        bid = str(biomarker_id).strip()
        if not bid:
            return False

        # 1. Remove from custom file
        custom_items = self._read_custom_file()
        filtered = [item for item in custom_items if str(item.get("id")) != bid]
        self._write_custom_file(filtered)

        # 2. Add to tombstoned deleted list
        deleted_ids = self._read_deleted_biomarkers()
        deleted_ids.add(bid)
        self._write_deleted_biomarkers(deleted_ids)

        # 3. Delete from Supabase
        try:
            from app.database import get_supabase
            sb = get_supabase()
            sb.table("biomarkers").delete().eq("id", bid).execute()
        except Exception as e:
            logger.debug(f"[STORAGE] Supabase biomarker delete skipped: {e}")

        return True

    def update_biomarker(self, biomarker_id: str, updates: dict) -> dict:
        """Update biomarker fields by id."""
        custom_items = self._read_custom_file()
        target = None
        for item in custom_items:
            if item.get("id") == biomarker_id:
                item.update(updates)
                target = item
                break
        if target:
            self._write_custom_file(custom_items)

        try:
            from app.database import get_supabase
            sb = get_supabase()
            res = sb.table("biomarkers").update(updates).eq("id", biomarker_id).execute()
            if res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"[STORAGE] Supabase biomarker update skipped: {e}")

        return target or {"id": biomarker_id, **updates}

    def _save_to_supabase(self, record: ReportRecord):
        """Writes/updates report record into Supabase PostgreSQL."""
        try:
            from app.database import get_supabase
            sb = get_supabase()
            # Match 001_init.sql CHECK constraint ('uploaded', 'needs_review', 'completed', 'failed', 'deleted')
            db_status = "needs_review" if record.status == "extracted" else record.status
            payload = {
                "id": record.report_id,
                "user_id": record.user_id,
                "filename": record.filename,
                "file_type": record.file_type,
                "status": db_status,
                "extracted_rows": record.extracted_rows or [],
                "results": record.results or [],
                "explanations": record.explanations or {},
                "created_at": record.created_at,
                "confirmed_at": record.confirmed_at,
                "deleted_at": record.deleted_at,
            }
            if not self._report_category_column_missing:
                payload["report_category"] = record.report_category

            try:
                sb.table("reports").upsert(payload).execute()
            except Exception as exc:
                if "report_category" not in str(exc).lower():
                    raise
                # Cache missing column state so later saves avoid extra 400 round-trips.
                if not self._report_category_column_missing:
                    logger.warning("[STORAGE] reports.report_category is missing; apply migration 003 to persist panel selection")
                    self._report_category_column_missing = True
                payload.pop("report_category", None)
                sb.table("reports").upsert(payload).execute()
        except RuntimeError as e:
            logger.debug(f"[STORAGE] Supabase reports sync skipped: {e}")
        except Exception as e:
            logger.warning(f"[STORAGE] Supabase reports sync error for {record.report_id}: {e}")

    def sync_report_to_db(self, record: ReportRecord) -> None:
        """Public helper suitable for FastAPI BackgroundTasks persistence."""
        self._save_to_supabase(record)

    def update_report(self, record: ReportRecord, sync_db: bool = True):
        """Updates in-memory record and optionally persists to Supabase."""
        self._reports[record.report_id] = record
        if sync_db:
            self._save_to_supabase(record)

    def create_report(
        self, user_id: str, filename: str, file_type: str, file_bytes: bytes,
        report_category: str = "other",
        sync_db: bool = True,
    ) -> ReportRecord:
        report_id = str(uuid.uuid4())
        record = ReportRecord(
            report_id=report_id,
            user_id=user_id,
            filename=filename,
            file_type=file_type,
            file_bytes=file_bytes,
            report_category=report_category,
        )
        self._reports[report_id] = record
        if sync_db:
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
                        report_category=row.get("report_category", "other"),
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
                    r.report_category = row.get("report_category", "other")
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
                    r.report_category = row.get("report_category", "other")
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

    def _mark_deleted(self, rec: ReportRecord) -> None:
        rec.status = "deleted"
        rec.deleted_at = datetime.now(timezone.utc).isoformat()
        rec.delete_source_file()

    def delete_report(self, report_id: str, user_id: str, is_admin: bool = False, sync_db: bool = True) -> Optional[ReportRecord]:
        rec = self.get_report(report_id, user_id=user_id, is_admin=is_admin)
        if not rec:
            return None
        self._mark_deleted(rec)
        if sync_db:
            self._save_to_supabase(rec)
        return rec

    def delete_reports_batch(
        self, report_ids: List[str], user_id: str, is_admin: bool = False, sync_db: bool = True
    ) -> tuple[List[str], List[str], List[ReportRecord]]:
        """Soft-delete multiple reports owned by user_id (or any for admin)."""
        deleted_ids: List[str] = []
        skipped_ids: List[str] = []
        records: List[ReportRecord] = []
        seen: set[str] = set()
        for raw_id in report_ids:
            rid = str(raw_id).strip()
            if not rid or rid in seen:
                continue
            seen.add(rid)
            rec = self.delete_report(rid, user_id=user_id, is_admin=is_admin, sync_db=sync_db)
            if rec:
                deleted_ids.append(rid)
                records.append(rec)
            else:
                skipped_ids.append(rid)
        return deleted_ids, skipped_ids, records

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
