"""
Unified Extractor Service.
Selects PyMuPDF for PDFs and OCR for image types.
"""

from __future__ import annotations

from typing import Any
from app.extractor.pdf_extractor import extract_from_pdf
from app.extractor.image_extractor import extract_from_image


def extract_report(file_bytes: bytes, filename: str, content_type: str) -> list[dict[str, Any]]:
    """
    Unified extraction pipeline.
    Returns list of dicts: [{"name": ..., "value": ..., "unit": ..., "reference_range": ...}]
    """
    fn_lower = filename.lower()
    ct_lower = content_type.lower()

    if fn_lower.endswith(".pdf") or "pdf" in ct_lower:
        rows = extract_from_pdf(file_bytes)
        if rows:
            return rows

    if any(fn_lower.endswith(ext) for ext in (".png", ".jpg", ".jpeg", ".webp")) or "image" in ct_lower:
        rows = extract_from_image(file_bytes)
        if rows:
            return rows

    # If extraction found no rows (e.g. handwriting, low contrast, or synthetic demo format)
    # return empty list so user can manually review / fill fields or fallback
    return []
