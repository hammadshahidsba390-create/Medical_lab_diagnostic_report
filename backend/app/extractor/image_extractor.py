"""
Image Extractor using AI Vision LLM and optional pytesseract / PIL.
Reads test names, values, units, and reference ranges from images.
"""

from __future__ import annotations

import io
import logging
import re
from typing import Any

from PIL import Image

from app.extractor.ai_extractor import extract_with_vision

logger = logging.getLogger(__name__)

try:
    import pytesseract
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False


_ROW_REGEX = re.compile(
    r"^(?P<name>[A-Za-z0-9\s\(\)\/\-\_]{2,35}?)\s+"
    r"(?P<value>[<>]?\s*[\d]+(?:[.,][\d]+)?)\s*"
    r"(?P<unit>[A-Za-z%\/µ\d\^]+)?\s+"
    r"(?P<range>[<>]?\s*[\d]+(?:[.,][\d]+)?\s*(?:-|–|—|to)\s*[\d]+(?:[.,][\d]+)?|[<>]\s*[\d]+(?:[.,][\d]+)?)"
)


def extract_from_image(file_bytes: bytes, mime_type: str = "image/png") -> list[dict[str, Any]]:
    """Extracts candidate rows from an image via Vision LLM, falling back to local OCR."""
    # 1. Primary: High-accuracy AI Vision Extraction (handles photos, angles, low-contrast)
    try:
        vision_rows = extract_with_vision(file_bytes, mime_type)
        if vision_rows:
            return vision_rows
    except Exception as e:
        logger.debug(f"[IMAGE_EXTRACTOR] AI Vision extraction failed: {e}")

    # 2. Secondary fallback: Local Tesseract OCR (if installed)
    if not OCR_AVAILABLE:
        return []

    try:
        img = Image.open(io.BytesIO(file_bytes))
        text = pytesseract.image_to_string(img)
    except Exception:
        return []

    rows: list[dict[str, Any]] = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        match = _ROW_REGEX.search(line)
        if match:
            rows.append({
                "name": match.group("name").strip(),
                "value": match.group("value").strip(),
                "unit": (match.group("unit") or "").strip(),
                "reference_range": match.group("range").strip(),
            })

    return rows
