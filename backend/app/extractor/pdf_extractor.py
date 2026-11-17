"""
PDF Extractor using pypdf and optional PyMuPDF / OCR.
Extracts candidate lab report rows from text-based and scanned PDFs.
"""

from __future__ import annotations

import io
import re
from typing import Any

# Try pypdf first (pure Python, reliable)
try:
    from pypdf import PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False

# Optional PyMuPDF
try:
    import pymupdf as fitz
    FITZ_AVAILABLE = True
except ImportError:
    try:
        import fitz
        FITZ_AVAILABLE = True
    except ImportError:
        FITZ_AVAILABLE = False


_ROW_REGEX = re.compile(
    r"^(?P<name>[A-Za-z0-9\s\(\)\/\-\_]{2,35}?)\s+"
    r"(?P<value>[<>]?\s*[\d]+(?:[.,][\d]+)?)\s*"
    r"(?P<unit>[A-Za-z%\/µ\d\^]+)?\s+"
    r"(?P<range>[<>]?\s*[\d]+(?:[.,][\d]+)?\s*(?:-|–|—|to)\s*[\d]+(?:[.,][\d]+)?|[<>]\s*[\d]+(?:[.,][\d]+)?)"
)


def extract_from_pdf(file_bytes: bytes) -> list[dict[str, Any]]:
    """Extracts text from a PDF and parses candidate test rows."""
    all_text = ""

    if PYPDF_AVAILABLE:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    all_text += "\n" + text
        except Exception:
            pass

    if not all_text.strip() and FITZ_AVAILABLE:
        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
            for page in doc:
                text = page.get_text("text")
                if text:
                    all_text += "\n" + text
            doc.close()
        except Exception:
            pass

    rows: list[dict[str, Any]] = []
    for line in all_text.splitlines():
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
