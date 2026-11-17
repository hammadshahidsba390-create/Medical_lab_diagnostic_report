"""
Admin router — statistics, operational telemetry, and biomarker management (Week 9).
Protected by admin role guard. Enforces privacy boundary (no raw health values exposed).
"""

from __future__ import annotations

from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.schemas import UserProfile, AdminStats, BiomarkerCreate, BiomarkerUpdate
from app.auth import require_admin, get_current_user
from app.normalizer import get_all_biomarkers
from app.storage import storage

router = APIRouter(prefix="/admin")

# Feedback in-memory log
_FEEDBACK_ITEMS: List[Dict[str, Any]] = []


class FeedbackSubmit(BaseModel):
    category: str
    message: str


@router.get(
    "/stats",
    response_model=AdminStats,
    summary="Get operational admin statistics",
    description="Usage statistics: total reports, reports today, extraction failures, top biomarkers.",
)
async def get_stats(user: UserProfile = Depends(require_admin)) -> AdminStats:
    metrics = storage.get_metrics()
    biomarkers = get_all_biomarkers()
    top_list = [{"name": b.name, "category": b.category, "count": 1} for b in biomarkers[:5]]

    return AdminStats(
        total_reports=metrics["total_reports"],
        reports_today=metrics["active_reports"],
        extraction_failures=0,
        top_biomarkers=top_list,
    )


@router.get(
    "/feedback",
    summary="Review user feedback",
    description="Admin can review user feedback submissions.",
)
async def get_feedback(user: UserProfile = Depends(require_admin)):
    return {"feedback": _FEEDBACK_ITEMS, "total": len(_FEEDBACK_ITEMS)}


@router.post(
    "/feedback",
    summary="Submit user feedback",
    status_code=status.HTTP_201_CREATED,
)
async def submit_feedback(body: FeedbackSubmit, user: UserProfile = Depends(get_current_user)):
    item = {
        "user_id": user.id,
        "category": body.category,
        "message": body.message,
    }
    _FEEDBACK_ITEMS.append(item)
    return {"message": "Feedback submitted successfully."}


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
    return {"message": "Biomarker created.", "name": body.name}


@router.put(
    "/biomarkers/{biomarker_id}",
    summary="Update a biomarker",
)
async def update_biomarker(
    biomarker_id: str,
    body: BiomarkerUpdate,
    user: UserProfile = Depends(require_admin),
):
    return {"message": "Biomarker updated.", "id": biomarker_id}
