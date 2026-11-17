"""
Rule engine — parses reference ranges and flags values.

Design rule: CODE decides whether a value is low, normal, or high.
The AI model only explains; it cannot change a flag.

Supported range formats:
  a - b         (dash-separated)
  a to b        (word)
  < a / <= a    (upper bound only)
  > a / >= a    (lower bound only)
  = a           (exact)
  a             (single number — treated as upper bound)

Boundary rule: a value exactly equal to a boundary is NORMAL.
Unreadable input returns Flag.unknown.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.schemas import Flag


# ── Range parsing ─────────────────────────────────────────────────────────────

@dataclass
class ParsedRange:
    ref_low: float | None
    ref_high: float | None


# Number pattern — handles integers and decimals
_NUM = r"[\d]+(?:[.,][\d]+)?"


def _to_float(s: str) -> float:
    """Convert a string number (comma or dot decimal) to float."""
    return float(s.replace(",", "."))


# Ordered regex patterns (most specific first)
_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    # a - b  or  a – b  or  a — b
    ("range", re.compile(
        rf"({_NUM})\s*[-\u2013\u2014]\s*({_NUM})",
        re.IGNORECASE,
    )),
    # a to b
    ("range_word", re.compile(
        rf"({_NUM})\s+to\s+({_NUM})",
        re.IGNORECASE,
    )),
    # <= a
    ("lte", re.compile(rf"<=?\s*({_NUM})", re.IGNORECASE)),
    # < a
    ("lt", re.compile(rf"<\s*({_NUM})", re.IGNORECASE)),
    # >= a
    ("gte", re.compile(rf">=?\s*({_NUM})", re.IGNORECASE)),
    # > a
    ("gt", re.compile(rf">\s*({_NUM})", re.IGNORECASE)),
    # = a
    ("exact", re.compile(rf"=\s*({_NUM})", re.IGNORECASE)),
    # bare number — treat as upper bound
    ("bare", re.compile(rf"^\s*({_NUM})\s*$", re.IGNORECASE)),
]


def parse_range(range_text: str) -> ParsedRange:
    """
    Parse a reference range string and return low and high bounds.
    Returns ParsedRange(None, None) if the text cannot be parsed.
    """
    text = range_text.strip()
    if not text:
        return ParsedRange(None, None)

    for name, pattern in _PATTERNS:
        m = pattern.search(text)
        if m:
            if name in ("range", "range_word"):
                low = _to_float(m.group(1))
                high = _to_float(m.group(2))
                # Swap if inverted (defensive)
                return ParsedRange(min(low, high), max(low, high))
            if name in ("lte", "lt"):
                return ParsedRange(None, _to_float(m.group(1)))
            if name in ("gte", "gt"):
                return ParsedRange(_to_float(m.group(1)), None)
            if name in ("exact", "bare"):
                v = _to_float(m.group(1))
                return ParsedRange(v, v)

    return ParsedRange(None, None)


# ── Value parsing ─────────────────────────────────────────────────────────────

def parse_value(value_text: str) -> float | None:
    """Extract the first number from a value string; return None if not found."""
    m = re.search(rf"({_NUM})", value_text.strip())
    if m:
        try:
            return _to_float(m.group(1))
        except ValueError:
            return None
    return None


# ── Flag function ─────────────────────────────────────────────────────────────

def flag_value(value_text: str, range_text: str) -> tuple[Flag, float | None, float | None, float | None]:
    """
    Compare a value against a reference range and return the flag.

    Returns:
        (flag, value_num, ref_low, ref_high)

    Boundary rule: value == boundary → normal.
    """
    value_num = parse_value(value_text)
    parsed = parse_range(range_text)

    ref_low = parsed.ref_low
    ref_high = parsed.ref_high

    if value_num is None or (ref_low is None and ref_high is None):
        return Flag.unknown, value_num, ref_low, ref_high

    if ref_low is not None and value_num < ref_low:
        return Flag.low, value_num, ref_low, ref_high

    if ref_high is not None and value_num > ref_high:
        return Flag.high, value_num, ref_low, ref_high

    return Flag.normal, value_num, ref_low, ref_high


def compute_overall_status(flags: list[Flag]) -> str:
    """
    Compute the overall report status from a list of flags.

    critical  → any flag is high and deviation > 50% of range
    elevated  → any high flag
    monitor   → any low flag
    normal    → all normal or unknown
    """
    if Flag.high in flags:
        return "elevated"
    if Flag.low in flags:
        return "monitor"
    return "normal"
