"""
Gemini Explainer Service.
Generates calm, plain-English educational explanations for laboratory biomarkers.
Adheres strictly to the educational safety boundary.
"""

from __future__ import annotations

import json
from typing import Any
import httpx

from app.config import settings

FORBIDDEN_WORDS = [
    "you have",
    "diagnose",
    "diagnosis",
    "prescribe",
    "prescription",
    "take medication",
    "stop taking",
    "cure",
    "disease detected",
]

SAFE_FALLBACK_TEMPLATE = (
    "This biomarker was flagged outside the printed reference range on this specific report. "
    "Values can fluctuate based on hydration, diet, stress, time of day, and laboratory equipment. "
    "Only a qualified clinician can interpret what this value means in the context of your overall health."
)


def _sanitize_explanation(text: str) -> str:
    """Ensure no diagnostic or prescriptive assertions are made."""
    lower = text.lower()
    for word in FORBIDDEN_WORDS:
        if word in lower:
            return SAFE_FALLBACK_TEMPLATE
    return text.strip()


async def generate_explanation(
    biomarker_name: str,
    canonical_name: str | None,
    value: str,
    unit: str,
    reference_range: str,
    flag: str,
    biomarker_description: str = "",
) -> str:
    """
    Generates plain-English educational explanation for a biomarker result.
    If GEMINI_API_KEY is not set or network fails, returns safe educational context.
    """
    display_name = canonical_name or biomarker_name

    # Check for Gemini API key
    if not settings.gemini_api_key or settings.gemini_api_key.startswith("your-") or "placeholder" in settings.gemini_api_key:
        if biomarker_description:
            return (
                f"{display_name}: {biomarker_description} "
                f"Your report shows a value of {value} {unit} compared to the printed reference range ({reference_range}), "
                f"which is classified as {flag}. Discuss this with your healthcare provider for clinical evaluation."
            )
        return (
            f"The result for {display_name} is {value} {unit} (reference interval: {reference_range}). "
            f"This is classified as {flag}. Reference ranges vary by laboratory and individual clinical history."
        )

    prompt = f"""
You are an educational medical communication assistant. 
Explain what the biomarker '{display_name}' measures in plain English (reading level: grade 8).
The report lists: Value = {value} {unit}, Reference Range = {reference_range}, Status = {flag}.

CRITICAL SAFETY RULES:
1. DO NOT diagnose any condition or disease.
2. DO NOT use the words 'you have', 'diagnosis', 'prescribe', 'treatment', or 'cure'.
3. State that reference ranges vary by lab, and this explanation is strictly educational.
4. Keep the explanation under 90 words.
"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.gemini_api_key}"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                url,
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.2, "maxOutputTokens": 150},
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return _sanitize_explanation(text)
            else:
                return SAFE_FALLBACK_TEMPLATE
    except Exception:
        return SAFE_FALLBACK_TEMPLATE
