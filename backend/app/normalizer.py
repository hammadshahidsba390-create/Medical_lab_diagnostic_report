"""
Normalizer — maps printed test names to canonical biomarkers.

Strategy:
  1. Exact alias match (case-insensitive, stripped)
  2. Whole-string fuzzy match only against aliases of 5+ characters
     (short aliases like "Na" are too ambiguous for fuzzy matching)

The conservative fuzzy threshold avoids false positives — for example,
"Patient Name" must not match "sodium" via the alias "Na".
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from pathlib import Path

logger = logging.getLogger(__name__)

# ── Types ─────────────────────────────────────────────────────────────────────

@dataclass
class BiomarkerInfo:
    id: str
    name: str
    category: str
    unit: str
    description: str
    source_url: str
    aliases: list[str] = field(default_factory=list)


@dataclass
class MatchResult:
    biomarker: BiomarkerInfo | None
    score: float  # 1.0 = exact alias, 0.0–0.99 = fuzzy, 0.0 = no match


# ── Biomarker database (loaded once) ─────────────────────────────────────────

_DATA_FILE = Path(__file__).parent / "data" / "biomarkers.json"
_biomarkers: list[BiomarkerInfo] = []
_alias_map: dict[str, BiomarkerInfo] = {}


def _load_biomarkers() -> None:
    """Load biomarkers from static JSON and Supabase (if available).
    Supabase rows override JSON entries with the same `id`.
    """
    global _biomarkers, _alias_map
    if _biomarkers:
        return

    # Load static JSON (fallback data)
    try:
        with open(_DATA_FILE, encoding="utf-8") as f:
            raw = json.load(f)
    except Exception as e:
        logger.debug(f"[NORMALIZER] Failed to read JSON file: {e}")
        raw = []

    # Load dynamic biomarkers and deleted tombstones from storage
    deleted_ids = set()
    try:
        from app.storage import storage
        dynamic_rows = storage.get_biomarkers()
        deleted_ids = storage.get_deleted_biomarker_ids()
    except Exception as e:
        logger.debug(f"[NORMALIZER] Dynamic biomarker fetch failed: {e}")
        dynamic_rows = []

    # Merge: dynamic storage wins on duplicate ids; omit deleted/tombstoned items
    merged = {item["id"]: item for item in raw if str(item.get("id")) not in deleted_ids}
    for row in dynamic_rows:
        row_id = str(row.get("id"))
        if row_id not in deleted_ids:
            merged[row_id] = row

    for item in merged.values():
        bio = BiomarkerInfo(
            id=item["id"],
            name=item["name"],
            category=item["category"],
            unit=item.get("unit", ""),
            description=item.get("description", ""),
            source_url=item.get("source_url", ""),
            aliases=item.get("aliases", []),
        )
        _biomarkers.append(bio)
        for alias in bio.aliases:
            _alias_map[_clean(alias)] = bio

def reload_biomarkers() -> None:
    """Clear caches and reload biomarkers from storage. Call after admin updates."""
    global _biomarkers, _alias_map
    _biomarkers.clear()
    _alias_map.clear()
    _load_biomarkers()


def _clean(text: str) -> str:
    """Normalize text for matching: lowercase, strip, collapse whitespace."""
    return re.sub(r"\s+", " ", text.strip().lower())


# ── Fuzzy matching ────────────────────────────────────────────────────────────

def _levenshtein(s1: str, s2: str) -> int:
    """Compute the Levenshtein distance between two strings."""
    if len(s1) < len(s2):
        return _levenshtein(s2, s1)
    if len(s2) == 0:
        return len(s1)

    prev_row = range(len(s2) + 1)
    for i, c1 in enumerate(s1):
        curr_row = [i + 1]
        for j, c2 in enumerate(s2):
            insertions = prev_row[j + 1] + 1
            deletions = curr_row[j] + 1
            substitutions = prev_row[j] + (c1 != c2)
            curr_row.append(min(insertions, deletions, substitutions))
        prev_row = curr_row

    return prev_row[-1]


def _similarity(s1: str, s2: str) -> float:
    """Return a 0-to-1 similarity score (1 = identical)."""
    max_len = max(len(s1), len(s2))
    if max_len == 0:
        return 1.0
    return 1.0 - (_levenshtein(s1, s2) / max_len)


# ── Public API ────────────────────────────────────────────────────────────────

FUZZY_THRESHOLD = 0.80  # Conservative to avoid false positives
MIN_ALIAS_LEN_FOR_FUZZY = 5  # Short aliases skipped in fuzzy matching


def normalize(test_name: str) -> MatchResult:
    """
    Map a printed test name to a canonical biomarker.

    Returns MatchResult with the biomarker and confidence score.
    """
    _load_biomarkers()

    cleaned = _clean(test_name)
    if not cleaned:
        return MatchResult(biomarker=None, score=0.0)

    # 1. Exact alias match
    if cleaned in _alias_map:
        return MatchResult(biomarker=_alias_map[cleaned], score=1.0)

    # 2. Fuzzy match against long aliases only
    best_score = 0.0
    best_match: BiomarkerInfo | None = None

    for alias_clean, bio in _alias_map.items():
        if len(alias_clean) < MIN_ALIAS_LEN_FOR_FUZZY:
            continue
        score = _similarity(cleaned, alias_clean)
        if score > best_score and score >= FUZZY_THRESHOLD:
            best_score = score
            best_match = bio

    return MatchResult(biomarker=best_match, score=best_score)


def get_all_biomarkers() -> list[BiomarkerInfo]:
    """Return all loaded biomarkers."""
    _load_biomarkers()
    return list(_biomarkers)


def get_biomarker_by_id(biomarker_id: str) -> BiomarkerInfo | None:
    """Get a single biomarker by ID."""
    _load_biomarkers()
    for bio in _biomarkers:
        if bio.id == biomarker_id:
            return bio
    return None
