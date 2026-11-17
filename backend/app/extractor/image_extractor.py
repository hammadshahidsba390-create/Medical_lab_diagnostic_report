"""
Image Extractor using pytesseract and PIL.
Reads test names, values, units, and reference ranges from images.
"""

from __future__ import annotations

import io
import re
from typing import Any
from PIL import Image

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


def extract_from_image(file_bytes: bytes) -> list[dict[str, Any]]:
    """Extracts candidate rows from an image via OCR."""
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
