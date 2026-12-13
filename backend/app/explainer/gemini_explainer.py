"""
Multi-Provider Explainer Service (Cascading Failover Pipeline).
Generates calm, plain-English educational explanations for laboratory biomarkers.
Cascades gracefully: Groq -> Gemini -> OpenRouter -> Local Medical Catalog.
Adheres strictly to the educational safety boundary.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

import httpx

from app.config import settings
from app.normalizer import normalize

logger = logging.getLogger(__name__)

# Brief cooldown when Groq returns 429 or times out so parallel calls fail over fast.
_groq_cooldown_until: float = 0.0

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


def build_educational_explanation(
    display_name: str,
    value: str,
    unit: str,
    reference_range: str,
    flag: str,
    biomarker_description: str = "",
) -> str:
    """Builds a rich, personalized, biomarker-specific educational explanation."""
    unit_str = f" {unit}" if unit else ""
    range_str = f" (printed reference range: {reference_range})" if reference_range else ""

    flag_desc = "within the typical expected reference range"
    if flag == "low":
        flag_desc = "below the printed reference range"
    elif flag == "high":
        flag_desc = "above the printed reference range"
    elif flag == "unknown":
        flag_desc = "outside standard reference intervals"

    desc = biomarker_description.strip()
    if not desc:
        match = normalize(display_name)
        if match and match.biomarker and match.biomarker.description:
            desc = match.biomarker.description.strip()

    if not desc:
        desc = f"{display_name} is an important biological marker evaluated in standard diagnostic laboratory panels."

    return (
        f"{display_name}: {desc} "
        f"Your report lists a value of {value}{unit_str}{range_str}, which is classified as {flag_desc}. "
        f"Individual values can vary due to hydration, timing, diet, and lab methods. "
        f"Please discuss this result with your doctor for clinical interpretation in your personal context."
    )


def _sanitize_explanation(
    text: str,
    display_name: str,
    value: str,
    unit: str,
    reference_range: str,
    flag: str,
    biomarker_description: str,
) -> str:
    """Ensure no diagnostic or prescriptive assertions are made."""
    lower = text.lower()
    for word in FORBIDDEN_WORDS:
        if word in lower:
            logger.info(f"[EXPLAINER] Forbidden word '{word}' intercepted in AI output. Using rich clinical explanation.")
            return build_educational_explanation(
                display_name, value, unit, reference_range, flag, biomarker_description
            )
    return text.strip()


async def _post_json(
    url: str,
    payload: dict[str, Any],
    headers: dict[str, str] | None = None,
    timeout: float = 10.0,
    client: httpx.AsyncClient | None = None,
) -> httpx.Response:
    """Issue a JSON POST using a shared client when provided."""
    if client is not None:
        return await client.post(url, json=payload, headers=headers, timeout=timeout)
    async with httpx.AsyncClient(timeout=timeout) as temp_client:
        return await temp_client.post(url, json=payload, headers=headers)


async def _call_groq(prompt: str, client: httpx.AsyncClient | None = None) -> str | None:
    """Call Groq API (ultra-fast LLM) with short timeout and rate-limit cooldown."""
    global _groq_cooldown_until
    if not settings.groq_api_key or "placeholder" in settings.groq_api_key:
        return None
    if time.monotonic() < _groq_cooldown_until:
        return None

    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": "qwen/qwen3.8-27b",
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are a calm, educational medical communication assistant. "
                    "Explain what the biomarker measures in plain English without diagnosing or prescribing."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 150,
    }

    try:
        resp = await _post_json(url, payload, headers=headers, timeout=4.5, client=client)
        if resp.status_code == 200:
            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()
        if resp.status_code == 429:
            _groq_cooldown_until = time.monotonic() + 30.0
        logger.warning(f"[EXPLAINER] Groq returned {resp.status_code}")
    except Exception as e:
        _groq_cooldown_until = time.monotonic() + 15.0
        logger.warning(f"[EXPLAINER] Groq call error: {e}")
    return None


async def _call_gemini(prompt: str, client: httpx.AsyncClient | None = None) -> str | None:
    """Call Google Gemini API."""
    if not settings.gemini_api_key or "placeholder" in settings.gemini_api_key:
        return None

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={settings.gemini_api_key}"
    try:
        resp = await _post_json(
            url,
            {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.2, "maxOutputTokens": 300},
            },
            timeout=10.0,
            client=client,
        )
        if resp.status_code == 200:
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        logger.warning(f"[EXPLAINER] Gemini returned {resp.status_code}")
    except Exception as e:
        logger.warning(f"[EXPLAINER] Gemini call error: {e}")
    return None


async def _call_openrouter(prompt: str, client: httpx.AsyncClient | None = None) -> str | None:
    """Call OpenRouter API."""
    if not settings.open_router_api_key or "placeholder" in settings.open_router_api_key:
        return None

    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.open_router_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://medreport.ai",
        "X-Title": "MedReport Interpreter",
    }
    payload = {
        "model": "nvidia/nemotron-3.5-lightning:free",
        "messages": [
            {
                "role": "system",
                "content": "You are a calm educational healthcare assistant.",
            },
            {"role": "user", "content": prompt},
        ],
        "max_tokens": 150,
    }
    try:
        resp = await _post_json(url, payload, headers=headers, timeout=10.0, client=client)
        if resp.status_code == 200:
            data = resp.json()
            choices = data.get("choices", [])
            if choices and choices[0].get("message", {}).get("content"):
                return choices[0]["message"]["content"].strip()
    except Exception as e:
        logger.warning(f"[EXPLAINER] OpenRouter call error: {e}")
    return None


async def generate_explanation(
    biomarker_name: str,
    canonical_name: str | None,
    value: str,
    unit: str,
    reference_range: str,
    flag: str,
    biomarker_description: str = "",
    client: httpx.AsyncClient | None = None,
) -> str:
    """
    Generates plain-English educational explanation using multi-provider failover:
    Tier 1: Groq (ultra-fast, active)
    Tier 2: Google Gemini (if Groq fails or unavailable)
    Tier 3: OpenRouter (gateway failover)
    Tier 4: Local Deterministic Medical Catalog (100% reliable offline safety)
    """
    display_name = canonical_name or biomarker_name

    prompt = f"""Explain what the biomarker '{display_name}' measures in plain English (reading level: grade 8).
The report lists: Value = {value} {unit}, Reference Range = {reference_range}, Status = {flag}.

CRITICAL SAFETY RULES:
1. DO NOT diagnose any condition or disease.
2. DO NOT use words like 'you have', 'diagnose', 'diagnosis', 'prescribe', 'prescription', or 'cure'.
3. State what this biomarker does in the body, compare the patient's value to the reference range calmly, and advise discussing with their doctor.
4. Keep the explanation under 80 words."""

    # 1. Try Groq (Primary active ultra-fast)
    text = await _call_groq(prompt, client=client)
    if text:
        logger.info(f"[EXPLAINER] Successfully generated via Groq for '{display_name}'")
        return _sanitize_explanation(text, display_name, value, unit, reference_range, flag, biomarker_description)

    # 2. Try Gemini
    text = await _call_gemini(prompt, client=client)
    if text:
        logger.info(f"[EXPLAINER] Successfully generated via Gemini for '{display_name}'")
        return _sanitize_explanation(text, display_name, value, unit, reference_range, flag, biomarker_description)

    # 3. Try OpenRouter
    text = await _call_openrouter(prompt, client=client)
    if text:
        logger.info(f"[EXPLAINER] Successfully generated via OpenRouter for '{display_name}'")
        return _sanitize_explanation(text, display_name, value, unit, reference_range, flag, biomarker_description)

    # 4. Local Deterministic Medical Catalog Fallback
    logger.info(f"[EXPLAINER] AI providers unavailable. Using local clinical catalog for '{display_name}'")
    return build_educational_explanation(display_name, value, unit, reference_range, flag, biomarker_description)


async def generate_explanations_batch(
    results: list[dict[str, Any]],
    max_concurrency: int = 5,
) -> None:
    """Generate missing plain-English explanations concurrently across biomarkers."""
    pending = [res for res in results if not res.get("explanation")]
    if not pending:
        return

    semaphore = asyncio.Semaphore(max_concurrency)
    async with httpx.AsyncClient() as shared_client:
        async def _explain_one(res: dict[str, Any]) -> None:
            async with semaphore:
                res["explanation"] = await generate_explanation(
                    biomarker_name=res["raw_name"],
                    canonical_name=res.get("canonical_name"),
                    value=res["value_text"],
                    unit=res["unit"],
                    reference_range=res["range_text"],
                    flag=res["flag"],
                    biomarker_description=res.get("biomarker_description", ""),
                    client=shared_client,
                )

        await asyncio.gather(*(_explain_one(res) for res in pending))
