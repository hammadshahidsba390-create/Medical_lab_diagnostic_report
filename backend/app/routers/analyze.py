"""
POST /api/v1/analyze — Public analysis endpoint.

Accepts test rows, runs normalization + rule engine, returns flagged results.
This is the core endpoint that works WITHOUT authentication for testing.
"""

from fastapi import APIRouter

from app.normalizer import normalize
from app.rules import flag_value, compute_overall_status
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    AnalysisSummary,
    FlaggedRow,
    Flag,
)

router = APIRouter()


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    summary="Analyze lab report rows",
    description=(
        "Submit test rows from a lab report. The rule engine parses reference ranges "
        "and flags each value as low, normal, high, or unknown. "
        "This endpoint is public and does not require authentication."
    ),
    responses={
        422: {"description": "Validation error — check row format"},
    },
)
async def analyze_rows(request: AnalyzeRequest) -> AnalyzeResponse:
    results: list[FlaggedRow] = []

    for row in request.rows:
        # Normalize: map printed name to canonical biomarker
        match = normalize(row.name)

        # Flag: parse range and compare value
        flag, value_num, ref_low, ref_high = flag_value(row.value, row.reference_range)

        results.append(FlaggedRow(
            name=row.name,
            canonical_name=match.biomarker.name if match.biomarker else None,
            biomarker_id=match.biomarker.id if match.biomarker else None,
            value=row.value,
            value_num=value_num,
            unit=row.unit or (match.biomarker.unit if match.biomarker else ""),
            reference_range=row.reference_range,
            ref_low=ref_low,
            ref_high=ref_high,
            flag=flag,
            match_score=match.score,
        ))

    # Compute summary counts
    flags = [r.flag for r in results]
    summary = AnalysisSummary(
        total=len(results),
        normal=flags.count(Flag.normal),
        low=flags.count(Flag.low),
        high=flags.count(Flag.high),
        unknown=flags.count(Flag.unknown),
    )

    return AnalyzeResponse(results=results, summary=summary)
