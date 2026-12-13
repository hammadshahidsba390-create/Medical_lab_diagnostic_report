"""
Unified Extractor Service.
Selects PyMuPDF/AI for PDFs and Multimodal Vision for image types.
"""

from __future__ import annotations

from typing import Any

from app.extractor.image_extractor import extract_from_image
from app.extractor.pdf_extractor import extract_from_pdf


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
        mime = "image/png"
        if fn_lower.endswith(".jpg") or fn_lower.endswith(".jpeg") or "jpeg" in ct_lower or "jpg" in ct_lower:
            mime = "image/jpeg"
        elif fn_lower.endswith(".webp") or "webp" in ct_lower:
            mime = "image/webp"
        elif "png" in ct_lower:
            mime = "image/png"

        rows = extract_from_image(file_bytes, mime_type=mime)
        if rows:
            return rows

    return []
