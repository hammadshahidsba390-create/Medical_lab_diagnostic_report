"""
PDF Extractor using PyMuPDF / pypdf and AI Extraction (Vision + LLM fallback).
Extracts candidate lab report rows from text-based and scanned image PDFs.
"""

from __future__ import annotations

import io
import logging
import re
from typing import Any

from app.extractor.ai_extractor import extract_from_raw_text, extract_with_vision

logger = logging.getLogger(__name__)

# Try PyMuPDF first
try:
    import pymupdf as fitz
    FITZ_AVAILABLE = True
except ImportError:
    try:
        import fitz
        FITZ_AVAILABLE = True
    except ImportError:
        FITZ_AVAILABLE = False

# Try pypdf fallback
try:
    from pypdf import PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False


_ROW_REGEX = re.compile(
    r"^(?P<name>[A-Za-z0-9\s\(\)\/\-\_]{2,35}?)\s+"
    r"(?P<value>[<>]?\s*[\d]+(?:[.,][\d]+)?)\s*"
    r"(?P<unit>[A-Za-z%\/µ\d\^]+)?\s+"
    r"(?P<range>[<>]?\s*[\d]+(?:[.,][\d]+)?\s*(?:-|–|—|to)\s*[\d]+(?:[.,][\d]+)?|[<>]\s*[\d]+(?:[.,][\d]+)?)"
)


def extract_from_pdf(file_bytes: bytes) -> list[dict[str, Any]]:
    """
    Extracts lab rows from a PDF file.
    Workflow:
    1. Extract selectable text from PDF.
    2. Try fast regex pattern matching.
    3. If regex returns 0 rows, use AI raw-text parser (Groq / Gemini / OpenRouter).
    4. If selectable text is empty or yields 0 rows (scanned/raster PDF), render pages to images and use Multimodal Vision.
    """
    all_text = ""

    # 1. Extract text using PyMuPDF or pypdf
    if FITZ_AVAILABLE:
        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
            for page in doc:
                text = page.get_text("text")
                if text:
                    all_text += "\n" + text
            doc.close()
        except Exception as e:
            logger.debug(f"[PDF_EXTRACTOR] PyMuPDF text extraction failed: {e}")

    if not all_text.strip() and PYPDF_AVAILABLE:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    all_text += "\n" + text
        except Exception as e:
            logger.debug(f"[PDF_EXTRACTOR] pypdf text extraction failed: {e}")

    # 2. If text was extracted, prioritize AI raw text extraction (handles complex tables & qualitative tests)
    if all_text.strip():
        try:
            ai_rows = extract_from_raw_text(all_text)
            if ai_rows:
                logger.info(f"[PDF_EXTRACTOR] AI raw text extracted {len(ai_rows)} rows from PDF")
                return ai_rows
        except Exception as e:
            logger.debug(f"[PDF_EXTRACTOR] AI text extraction failed: {e}")

        # Fallback to regex pattern matching if AI extraction was unavailable
        regex_rows: list[dict[str, Any]] = []
        for line in all_text.splitlines():
            line = line.strip()
            if not line:
                continue
            match = _ROW_REGEX.search(line)
            if match:
                regex_rows.append({
                    "name": match.group("name").strip(),
                    "value": match.group("value").strip(),
                    "unit": (match.group("unit") or "").strip(),
                    "reference_range": match.group("range").strip(),
                })

        if regex_rows:
            logger.info(f"[PDF_EXTRACTOR] Regex fallback matched {len(regex_rows)} rows from PDF text")
            return regex_rows

    # 4. If PDF is scanned or has no extractable text, render pages to images and use Multimodal Vision
    if FITZ_AVAILABLE:
        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
            total_pages = min(len(doc), 3)  # Render up to first 3 pages
            all_vision_rows: list[dict[str, Any]] = []

            for page_idx in range(total_pages):
                page = doc[page_idx]
                pix = page.get_pixmap(dpi=150)
                img_bytes = pix.tobytes("png")
                page_rows = extract_with_vision(img_bytes, mime_type="image/png")
                if page_rows:
                    all_vision_rows.extend(page_rows)

            doc.close()

            if all_vision_rows:
                # Deduplicate by test name
                seen = set()
                deduped = []
                for r in all_vision_rows:
                    key = r.get("name", "").lower()
                    if key not in seen:
                        seen.add(key)
                        deduped.append(r)
                logger.info(f"[PDF_EXTRACTOR] Vision extracted {len(deduped)} rows from scanned PDF pages")
                return deduped
        except Exception as e:
            logger.debug(f"[PDF_EXTRACTOR] Vision rendering from PDF failed: {e}")

    return []
