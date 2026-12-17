"""
Admin router — statistics, operational telemetry, and biomarker management (Week 9).
Protected by admin role guard. Enforces privacy boundary (no raw health values exposed).
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth import get_current_user, require_admin
from app.normalizer import get_all_biomarkers
from app.schemas import AdminStats, BiomarkerCreate, BiomarkerUpdate, UserProfile
from app.storage import storage

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin")

# Feedback local file persistence + in-memory store (use /tmp when running on Vercel read-only FS)
_FEEDBACK_FILE = (
    Path("/tmp/labreport-data/feedback.json")
    if os.getenv("VERCEL")
    else Path(__file__).parent.parent / "data" / "feedback.json"
)


def _load_local_feedback() -> list[dict[str, Any]]:
    try:
        if _FEEDBACK_FILE.exists():
            with open(_FEEDBACK_FILE, encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    return data
    except Exception as e:
        logger.debug(f"[FEEDBACK] Local file read error: {e}")
    return []


def _save_feedback_locally(items: list[dict[str, Any]]):
    try:
        _FEEDBACK_FILE.parent.mkdir(parents=True, exist_ok=True)
        with open(_FEEDBACK_FILE, "w", encoding="utf-8") as f:
            json.dump(items[:100], f, indent=2)
    except Exception as e:
        logger.debug(f"[FEEDBACK] Local file write error: {e}")


_FEEDBACK_ITEMS: list[dict[str, Any]] = _load_local_feedback()


class FeedbackSubmit(BaseModel):
    category: str
    message: str


@router.get(
    "/stats",
    response_model=AdminStats,
    summary="Get operational admin statistics",
    description="Usage statistics: total reports, reports today, extraction failures, top biomarkers, and telemetry breakdowns.",
)
async def get_stats(user: UserProfile = Depends(require_admin)) -> AdminStats:
    metrics = await asyncio.to_thread(storage.get_metrics)
    top_list = metrics.get("top_biomarkers") or []
    if not top_list:
        biomarkers = get_all_biomarkers()
        top_list = [{"name": b.name, "category": b.category, "count": 0} for b in biomarkers[:5]]

    return AdminStats(
        total_reports=metrics["total_reports"],
        reports_today=metrics["reports_today"],
        extraction_failures=metrics["extraction_failures"],
        top_biomarkers=top_list,
        active_reports=metrics["active_reports"],
        deleted_reports=metrics["deleted_reports"],
        total_biomarkers_evaluated=metrics["total_biomarkers_evaluated"],
        flagged_biomarkers=metrics["flagged_biomarkers"],
        category_breakdown=metrics["category_breakdown"],
        status_breakdown=metrics["status_breakdown"],
        daily_activity=metrics["daily_activity"],
    )


@router.get(
    "/feedback",
    summary="Review user feedback",
    description="Admin can review user feedback submissions.",
)
async def get_feedback(user: UserProfile = Depends(require_admin)):
    items: list[dict[str, Any]] = []
    supabase_ok = False
    try:
        from app.database import get_supabase
        sb = get_supabase()
        res = sb.table("feedback").select("*").order("created_at", desc=True).execute()
        if res.data:
            items = list(res.data)
            supabase_ok = True
    except Exception as exc:
        logger.debug(f"[FEEDBACK] Supabase read fallback: {exc}")

    # Only merge local items when Supabase is unavailable
    # When Supabase works, it is the single source of truth (local is just a write-ahead backup)
    if not supabase_ok:
        items = list(_FEEDBACK_ITEMS)
    else:
        # Deduplicate: build content fingerprints from Supabase items
        seen_fingerprints = set()
        seen_ids = set()
        for item in items:
            fp = (item.get("category", ""), item.get("message", ""))
            seen_fingerprints.add(fp)
            if item.get("id"):
                seen_ids.add(str(item["id"]))
        # Only add local items that are genuinely missing from Supabase
        for item in _FEEDBACK_ITEMS:
            item_id = str(item.get("id", ""))
            fp = (item.get("category", ""), item.get("message", ""))
            if item_id not in seen_ids and fp not in seen_fingerprints:
                items.append(item)

    return {"feedback": items, "total": len(items)}


@router.post(
    "/feedback",
    summary="Submit user feedback",
    status_code=status.HTTP_201_CREATED,
)
async def submit_feedback(body: FeedbackSubmit, user: UserProfile = Depends(get_current_user)):
    user_email = getattr(user, "email", "patient@labreport.ai")
    item = {
        "id": f"fb-{int(datetime.now(UTC).timestamp())}-{uuid.uuid4().hex[:6]}",
        "user_id": user.id,
        "user_email": user_email,
        "category": body.category,
        "message": body.message,
        "created_at": datetime.now(UTC).isoformat(),
    }

    try:
        from app.database import get_supabase
        sb = get_supabase()

        target_uuid = str(user.id)
        try:
            uuid.UUID(target_uuid)
        except (ValueError, TypeError):
            res_u = sb.table("users").select("id").eq("email", user_email).limit(1).execute()
            if res_u.data and len(res_u.data) > 0:
                target_uuid = str(res_u.data[0]["id"])
            else:
                target_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, user_email))

        db_payload = {
            "user_id": target_uuid,
            "category": body.category,
            "message": body.message,
            "created_at": item["created_at"],
        }
        res_fb = sb.table("feedback").insert(db_payload).execute()
        if res_fb.data and len(res_fb.data) > 0 and res_fb.data[0].get("id"):
            item["id"] = str(res_fb.data[0]["id"])
    except Exception as exc:
        logger.debug(f"[FEEDBACK] Supabase feedback insert skipped: {exc}")

    _FEEDBACK_ITEMS.insert(0, item)
    _save_feedback_locally(_FEEDBACK_ITEMS)

    return {"message": "Feedback submitted successfully.", "feedback": item}


@router.delete(
    "/feedback/{feedback_id}",
    summary="Moderate or dismiss user feedback",
    description="Admin can dismiss resolved or invalid user feedback entries.",
)
async def delete_feedback(
    feedback_id: str,
    user: UserProfile = Depends(require_admin),
):
    fid = str(feedback_id).strip()
    deleted_any = False
    matched_fp = None

    try:
        uuid.UUID(fid)
        from app.database import get_supabase
        sb = get_supabase()
        res = sb.table("feedback").delete().eq("id", fid).execute()
        if res.data and len(res.data) > 0:
            deleted_any = True
            row = res.data[0]
            matched_fp = (row.get("category", ""), row.get("message", ""))
    except (ValueError, TypeError):
        pass
    except Exception as exc:
        logger.debug(f"[FEEDBACK] Supabase feedback delete skipped: {exc}")

    remaining: list[dict[str, Any]] = []
    for existing in _FEEDBACK_ITEMS:
        same_id = str(existing.get("id", "")) == fid
        same_fp = matched_fp is not None and (existing.get("category", ""), existing.get("message", "")) == matched_fp
        if same_id or same_fp:
            deleted_any = True
            continue
        remaining.append(existing)

    if deleted_any:
        _FEEDBACK_ITEMS[:] = remaining
        _save_feedback_locally(_FEEDBACK_ITEMS)
        return {"message": "Feedback entry dismissed.", "feedback_id": fid}

    raise HTTPException(status_code=404, detail="Feedback submission not found.")


@router.get(
    "/biomarkers",
    summary="List all biomarkers",
)
async def list_biomarkers(user: UserProfile = Depends(require_admin)):
    biomarkers = get_all_biomarkers()
    return {
        "biomarkers": [
            {
                "id": b.id,
                "name": b.name,
                "category": b.category,
                "unit": b.unit,
                "description": b.description,
                "source_url": b.source_url,
                "aliases": b.aliases,
            }
            for b in biomarkers
        ],
        "total": len(biomarkers),
    }


@router.post(
    "/biomarkers",
    summary="Add a new biomarker",
    status_code=201,
)
async def create_biomarker(
    body: BiomarkerCreate,
    user: UserProfile = Depends(require_admin),
):
    # Persist to Supabase
    created = storage.create_biomarker(body.model_dump())
    # Refresh in‑memory cache
    from app.normalizer import reload_biomarkers
    reload_biomarkers()
    return {
        "message": "Biomarker created.",
        "biomarker": created,
    }


@router.put(
    "/biomarkers/{biomarker_id}",
    summary="Update a biomarker",
)
async def update_biomarker(
    biomarker_id: str,
    body: BiomarkerUpdate,
    user: UserProfile = Depends(require_admin),
):
    updated = storage.update_biomarker(biomarker_id, body.model_dump(exclude_unset=True))
    from app.normalizer import reload_biomarkers
    reload_biomarkers()
    return {"message": "Biomarker updated.", "biomarker": updated}


@router.delete(
    "/biomarkers/{biomarker_id}",
    summary="Delete a biomarker from catalog",
)
async def delete_biomarker(
    biomarker_id: str,
    user: UserProfile = Depends(require_admin),
):
    deleted = storage.delete_biomarker(biomarker_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Biomarker not found.")
    from app.normalizer import reload_biomarkers
    reload_biomarkers()
    return {
        "message": "Biomarker removed from catalog successfully.",
        "biomarker_id": biomarker_id,
    }
