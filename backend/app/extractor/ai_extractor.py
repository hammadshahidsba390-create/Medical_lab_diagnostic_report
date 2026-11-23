"""
AI Extractor Service.
Uses Multimodal Vision LLM (Gemini / OpenRouter / Groq) to accurately extract lab report tables
from images and scanned documents without requiring external binaries like tesseract.exe.
"""

from __future__ import annotations

import base64
import json
import logging
import re
from typing import Any, List
import requests

from app.config import settings

logger = logging.getLogger(__name__)

EXTRACTION_PROMPT = """You are a strict clinical laboratory data extraction system.
Your ONLY job is to read the EXACT test rows that are PRINTED on this medical laboratory report.

Return a JSON array where each item has exactly these 4 keys:
- "name": The test/biomarker name EXACTLY as printed on the report (e.g. "Hemoglobin", "Platelets", "Specific Gravity", "Protein", "Glucose")
- "value": The patient's result EXACTLY as printed (e.g. "11.2", "145", "1.025", "Absent", "Negative", "Clear", "Pale Yellow")
- "unit": The measurement unit EXACTLY as printed (e.g. "g/dL", "mg/dL", "ml", "HPF", or "" if none shown)
- "reference_range": The reference range EXACTLY as printed on this report (e.g. "12.0 - 16.0", "1.005 - 1.03", "Absent", "Negative", or "" if none shown)

CRITICAL RULES — VIOLATIONS ARE UNACCEPTABLE:
1. Extract ONLY tests that are EXPLICITLY VISIBLE and PRINTED on this document.
2. If there are 6 tests on the report, extract ONLY those 6 tests. If there are 14 tests, extract ONLY those 14 tests.
3. Do NOT invent, guess, hallucinate, or add ANY test that is not physically printed on the report.
4. Do NOT add "common" tests that you think should be on the report but are not printed.
5. Do NOT extract non-test administrative metadata:
   - NO patient demographics (Name, Age, Sex, Gender, Date of Birth, Phone, Address).
   - NO hospital/clinic headers or doctor names (Doctor, Referred By, Consultant, Pathologist).
   - NO lab tracking IDs (Lab No, MR No, Bill No, Invoice No, Reg No, Barcode, Sample ID).
   - NO dates or times (Collection Date, Reporting Date, Received Time).
   - NO specimen line (e.g. "Specimen: Urine") — extract only tests performed on the specimen.
   - NO section headers (e.g. 'PHYSICAL EXAMINATION', 'CHEMICAL EXAMINATION', 'HAEMATOLOGY', 'BIOCHEMISTRY').
6. Copy test names, values, units, and reference ranges EXACTLY as they appear — preserve qualitative findings like "Absent", "Clear", "Pale Yellow", "Negative".
7. Return ONLY a valid JSON array. No markdown, no commentary, no explanations.
8. If the document contains NO lab test rows, return an empty array: []
"""

_METADATA_IGNORE = {
    # Patient demographics
    "patient name", "patient", "name", "pt name", "patient's name",
    "age", "sex", "gender", "age / sex", "age/sex", "dob", "date of birth",
    # Order & Doctor info
    "referred by", "ref by", "ref. by", "doctor", "dr.", "dr name", "physician",
    "consultant", "pathologist", "technician", "signed by",
    # Identifiers & tracking
    "lab no", "lab number", "lab id", "mr no", "mrn", "bill no", "invoice no",
    "reg no", "registration no", "barcode", "sid", "sample id", "specimen id",
    "patient id", "pid", "visit id", "ip no", "op no", "bed no", "ward",
    # Dates & times
    "date", "time", "date & time", "collection date", "collection time",
    "reporting date", "reporting time", "received date", "received time",
    # Document artifacts
    "page", "page no", "page number", "page 1 of 1", "page 1 of 2",
    # Section headers (not actual test rows)
    "physical examination", "chemical examination", "microscopic examination",
    "macroscopic examination", "routine examination", "general examination",
    "haematology", "hematology", "biochemistry", "clinical pathology",
    "serology", "immunology", "microbiology", "urinalysis", "urine routine",
    "complete blood count", "cbc", "lipid profile", "liver function test",
    "renal function test", "metabolic panel", "thyroid profile",
    "end of report", "notes", "remarks", "comment", "comments", "interpretation",
    "method", "technology", "instrument", "specimen", "sample"
}


def _clean_json_response(content: str) -> list[dict[str, Any]]:
    """Clean markdown markers and parse JSON array with flexible key tolerance."""
    cleaned = content.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()

    # Find the outermost array brackets [...]
    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]

    try:
        data = json.loads(cleaned)
        if isinstance(data, list):
            valid_rows = []
            for item in data:
                if isinstance(item, dict):
                    name = (
                        item.get("name")
                        or item.get("test_name")
                        or item.get("biomarker")
                        or item.get("parameter")
                        or item.get("test")
                        or item.get("analyte")
                        or ""
                    )
                    value = (
                        item.get("value")
                        or item.get("result")
                        or item.get("patient_value")
                        or item.get("reading")
                        or item.get("finding")
                        or ""
                    )
                    unit = item.get("unit") or item.get("units") or ""
                    ref_range = (
                        item.get("reference_range")
                        or item.get("reference_interval")
                        or item.get("normal_range")
                        or item.get("ref_range")
                        or item.get("range")
                        or item.get("intervals")
                        or ""
                    )

                    name_str = str(name).strip()
                    val_str = str(value).strip()

                    # Filter out metadata lines and blank values
                    name_lower = name_str.lower().rstrip(":")
                    if not name_str or not val_str:
                        continue
                    if name_lower in _METADATA_IGNORE:
                        continue
                    if any(name_lower.startswith(prefix) for prefix in (
                        "patient", "dr.", "dr ", "doctor", "ref by", "referred by", "lab no", "sample id", "mr no", "bill no"
                    )):
                        continue

                    valid_rows.append({
                        "name": name_str,
                        "value": val_str,
                        "unit": str(unit).strip(),
                        "reference_range": str(ref_range).strip(),
                    })
            return valid_rows
    except Exception as e:
        logger.warning(f"[AI_EXTRACTOR] Failed to parse JSON: {e}. Raw content: {cleaned[:200]}")

    return []


def extract_with_vision(image_bytes: bytes, mime_type: str = "image/png") -> list[dict[str, Any]]:
    """Extracts lab table rows from an image using Vision LLM (Gemini -> OpenRouter)."""
    b64_img = base64.b64encode(image_bytes).decode("utf-8")

    # 1. Primary: Google Gemini 2.5 Flash Multimodal Vision (fast, high precision)
    gemini_key = os_env_get("GEMINI_API_KEY", "")
    if gemini_key and not gemini_key.startswith("placeholder"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key}"
            payload = {
                "contents": [{
                    "parts": [
                        {"text": EXTRACTION_PROMPT},
                        {"inlineData": {"mimeType": mime_type, "data": b64_img}}
                    ]
                }],
                "generationConfig": {"temperature": 0.0}
            }
            res = requests.post(url, json=payload, timeout=20)
            if res.status_code == 200:
                raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
                rows = _clean_json_response(raw_text)
                if rows:
                    logger.info(f"[AI_EXTRACTOR] Extracted {len(rows)} rows via Gemini Vision")
                    return rows
        except Exception as e:
            logger.debug(f"[AI_EXTRACTOR] Gemini Vision failed: {e}")

    # 2. Secondary: OpenRouter Vision
    data_uri = f"data:{mime_type};base64,{b64_img}"
    openrouter_key = os_env_get("OPEN_ROUTER_API_KEY", "")
    if openrouter_key:
        vision_models = [
            "nvidia/nemotron-3.5-super-vl:free",
            "google/gemini-2.0-flash-exp:free",
            "meta-llama/llama-3.2-11b-vision-instruct:free",
        ]
        for model in vision_models:
            try:
                headers = {
                    "Authorization": f"Bearer {openrouter_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://medreport.ai",
                    "X-Title": "MedReport Interpreter",
                }
                payload = {
                    "model": model,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {"type": "text", "text": EXTRACTION_PROMPT},
                                {"type": "image_url", "image_url": {"url": data_uri}},
                            ],
                        }
                    ],
                    "temperature": 0.0,
                }
                res = requests.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers=headers,
                    json=payload,
                    timeout=25,
                )
                if res.status_code == 200:
                    text_resp = res.json()["choices"][0]["message"]["content"]
                    rows = _clean_json_response(text_resp)
                    if rows:
                        logger.info(f"[AI_EXTRACTOR] Extracted {len(rows)} rows using {model}")
                        return rows
            except Exception as e:
                logger.debug(f"[AI_EXTRACTOR] Model {model} attempt failed: {e}")

    return []


def extract_from_raw_text(text: str) -> list[dict[str, Any]]:
    """Extracts lab rows from raw extracted text using Groq -> Gemini -> OpenRouter."""
    if not text or len(text.strip()) < 10:
        return []

    prompt = f"{EXTRACTION_PROMPT}\n\nHere is the raw text extracted from the laboratory report:\n---\n{text}\n---"

    # 1. Try Groq (ultra fast text model)
    groq_key = os_env_get("GROQ_API_KEY", "")
    if groq_key:
        try:
            headers = {
                "Authorization": f"Bearer {groq_key}",
                "Content-Type": "application/json",
            }
            payload = {
                "model": "qwen/qwen3.8-27b",
                "messages": [
                    {"role": "user", "content": prompt}
                ],
                "temperature": 0.0,
            }
            res = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=15,
            )
            if res.status_code == 200:
                raw_json = res.json()["choices"][0]["message"]["content"]
                rows = _clean_json_response(raw_json)
                if rows:
                    return rows
        except Exception as e:
            logger.debug(f"[AI_EXTRACTOR] Groq text extraction failed: {e}")

    # 2. Try Gemini Flash
    gemini_key = os_env_get("GEMINI_API_KEY", "")
    if gemini_key and not gemini_key.startswith("placeholder"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key}"
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.0}
            }
            res = requests.post(url, json=payload, timeout=15)
            if res.status_code == 200:
                raw_json = res.json()["candidates"][0]["content"]["parts"][0]["text"]
                rows = _clean_json_response(raw_json)
                if rows:
                    return rows
        except Exception as e:
            logger.debug(f"[AI_EXTRACTOR] Gemini text extraction failed: {e}")

    # 3. Try OpenRouter fallback
    openrouter_key = os_env_get("OPEN_ROUTER_API_KEY", "")
    if openrouter_key:
        try:
            headers = {
                "Authorization": f"Bearer {openrouter_key}",
                "Content-Type": "application/json",
            }
            payload = {
                "model": "nvidia/nemotron-3.5-lightning:free",
                "messages": [
                    {"role": "user", "content": prompt}
                ],
                "temperature": 0.0,
            }
            res = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=15,
            )
            if res.status_code == 200:
                raw_json = res.json()["choices"][0]["message"]["content"]
                rows = _clean_json_response(raw_json)
                if rows:
                    return rows
        except Exception as e:
            logger.debug(f"[AI_EXTRACTOR] OpenRouter text extraction failed: {e}")

    return []


def os_env_get(key: str, default: str = "") -> str:
    import os
    val = os.getenv(key)
    if val:
        return val
    # Check settings
    return getattr(settings, key.lower(), default)
