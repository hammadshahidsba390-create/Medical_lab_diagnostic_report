"""
Tests for the rule engine (rules.py).

Tests every reference range format, boundary cases, and bad input.
These are parameterized to achieve high coverage.
"""

import pytest

from app.rules import parse_range, parse_value, flag_value, compute_overall_status
from app.schemas import Flag


# ── parse_range tests ─────────────────────────────────────────────────────────

class TestParseRange:
    """Test all reference range formats documented in rules.py."""

    @pytest.mark.parametrize("text, expected_low, expected_high", [
        # Dash-separated
        ("4.0 - 10.0", 4.0, 10.0),
        ("4.0-10.0", 4.0, 10.0),
        ("4.0 – 10.0", 4.0, 10.0),  # en-dash
        ("4.0 — 10.0", 4.0, 10.0),  # em-dash
        # Word format
        ("4.0 to 10.0", 4.0, 10.0),
        ("12 to 16", 12.0, 16.0),
        # Upper bound only
        ("< 200", None, 200.0),
        ("<200", None, 200.0),
        ("<= 200", None, 200.0),
        ("<=200", None, 200.0),
        # Lower bound only
        ("> 60", 60.0, None),
        (">60", 60.0, None),
        (">= 60", 60.0, None),
        (">=60", 60.0, None),
        # Exact
        ("= 5.0", 5.0, 5.0),
        # Bare number
        ("200", 200.0, 200.0),
        # Comma decimal
        ("4,5 - 11,0", 4.5, 11.0),
        # Inverted (should swap)
        ("10.0 - 4.0", 4.0, 10.0),
        # Empty / unreadable
        ("", None, None),
        ("not a number", None, None),
        ("normal", None, None),
    ])
    def test_parse_range(self, text, expected_low, expected_high):
        result = parse_range(text)
        assert result.ref_low == expected_low
        assert result.ref_high == expected_high


# ── parse_value tests ─────────────────────────────────────────────────────────

class TestParseValue:
    @pytest.mark.parametrize("text, expected", [
        ("13.5", 13.5),
        ("13,5", 13.5),
        ("98", 98.0),
        ("< 5.0", 5.0),  # extracts the number part
        ("7.2 %", 7.2),
        ("", None),
        ("abc", None),
    ])
    def test_parse_value(self, text, expected):
        assert parse_value(text) == expected


# ── flag_value tests ──────────────────────────────────────────────────────────

class TestFlagValue:
    """Test the flag function with boundary rule: value == boundary → normal."""

    @pytest.mark.parametrize("value, range_text, expected_flag", [
        # Normal (inside range)
        ("5.0", "4.0 - 10.0", Flag.normal),
        ("7.0", "4.0 - 10.0", Flag.normal),
        # Normal (exactly at boundary)
        ("4.0", "4.0 - 10.0", Flag.normal),
        ("10.0", "4.0 - 10.0", Flag.normal),
        # Low (below range)
        ("3.9", "4.0 - 10.0", Flag.low),
        ("0.5", "4.0 - 10.0", Flag.low),
        # High (above range)
        ("10.1", "4.0 - 10.0", Flag.high),
        ("99.0", "4.0 - 10.0", Flag.high),
        # Upper bound only
        ("199", "< 200", Flag.normal),
        ("200", "< 200", Flag.normal),  # boundary = normal
        ("201", "< 200", Flag.high),
        # Lower bound only
        ("61", "> 60", Flag.normal),
        ("60", "> 60", Flag.normal),  # boundary = normal
        ("59", "> 60", Flag.low),
        # Unknown (bad input)
        ("abc", "4.0 - 10.0", Flag.unknown),
        ("5.0", "", Flag.unknown),
        ("", "", Flag.unknown),
        ("abc", "xyz", Flag.unknown),
        # Qualitative / textual tests
        ("Absent", "Absent", Flag.normal),
        ("Pale Yellow", "Pale Yellow", Flag.normal),
        ("Clear", "Clear", Flag.normal),
        ("Negative", "Negative", Flag.normal),
        ("Absent", "Negative", Flag.normal),
        ("Present", "Absent", Flag.high),
        ("Positive", "Negative", Flag.high),
        ("Trace", "Absent", Flag.high),
        ("Absent", "0 - 5", Flag.normal),
    ])
    def test_flag_value(self, value, range_text, expected_flag):
        flag, _, _, _ = flag_value(value, range_text)
        assert flag == expected_flag

    def test_flag_value_returns_numeric_values(self):
        flag, val_num, ref_low, ref_high = flag_value("5.0", "4.0 - 10.0")
        assert flag == Flag.normal
        assert val_num == 5.0
        assert ref_low == 4.0
        assert ref_high == 10.0


# ── compute_overall_status tests ─────────────────────────────────────────────

class TestOverallStatus:
    def test_all_normal(self):
        assert compute_overall_status([Flag.normal, Flag.normal, Flag.normal]) == "normal"

    def test_has_low(self):
        assert compute_overall_status([Flag.normal, Flag.low, Flag.normal]) == "monitor"

    def test_has_high(self):
        assert compute_overall_status([Flag.normal, Flag.high, Flag.normal]) == "elevated"

    def test_has_high_and_low(self):
        # High takes priority over low
        assert compute_overall_status([Flag.low, Flag.high, Flag.normal]) == "elevated"

    def test_unknown_only(self):
        assert compute_overall_status([Flag.unknown, Flag.unknown]) == "normal"

    def test_empty(self):
        assert compute_overall_status([]) == "normal"
