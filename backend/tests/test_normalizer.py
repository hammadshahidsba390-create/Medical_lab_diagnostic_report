"""
Tests for the normalizer (normalizer.py).

Tests:
  - Every alias maps back to its biomarker (exact match)
  - Fuzzy matching works for close strings
  - Short aliases are NOT fuzzy-matched (prevents false positives)
  - Regression: "Patient Name" must NOT match sodium (alias "Na")
"""

import pytest

from app.normalizer import normalize, get_all_biomarkers


class TestExactAliasMatch:
    """Every alias in biomarkers.json must map to its parent biomarker with score 1.0."""

    def test_all_aliases_resolve(self):
        biomarkers = get_all_biomarkers()
        for bio in biomarkers:
            for alias in bio.aliases:
                result = normalize(alias)
                assert result.biomarker is not None, f"Alias '{alias}' did not match any biomarker"
                assert result.biomarker.id == bio.id, (
                    f"Alias '{alias}' matched '{result.biomarker.id}' instead of '{bio.id}'"
                )
                assert result.score == 1.0, f"Alias '{alias}' should have exact score 1.0"

    @pytest.mark.parametrize("alias, expected_id", [
        ("hemoglobin", "hemoglobin"),
        ("Hemoglobin", "hemoglobin"),
        ("HGB", "hemoglobin"),
        ("hgb", "hemoglobin"),
        ("SGPT", "alt"),
        ("SGOT", "ast"),
        ("TLC", "wbc"),
        ("FBS", "glucose_fasting"),
        ("HbA1c", "hba1c"),
        ("LDL", "ldl"),
        ("HDL", "hdl"),
        ("TSH", "tsh"),
        ("ESR", "esr"),
        ("RBC", "rbc"),
        ("WBC", "wbc"),
        ("PLT", "platelets"),
        ("eGFR", "egfr"),
    ])
    def test_specific_aliases(self, alias, expected_id):
        result = normalize(alias)
        assert result.biomarker is not None
        assert result.biomarker.id == expected_id

    def test_case_insensitive(self):
        r1 = normalize("hemoglobin")
        r2 = normalize("HEMOGLOBIN")
        r3 = normalize("Hemoglobin")
        assert r1.biomarker == r2.biomarker == r3.biomarker

    def test_whitespace_handling(self):
        result = normalize("  hemoglobin  ")
        assert result.biomarker is not None
        assert result.biomarker.id == "hemoglobin"


class TestFuzzyMatch:
    """Fuzzy matching only applies to aliases with 5+ characters."""

    def test_close_string_matches(self):
        # "hemoglobn" is close to "hemoglobin" (1 char off)
        result = normalize("hemoglobn")
        assert result.biomarker is not None
        assert result.biomarker.id == "hemoglobin"
        assert 0.8 <= result.score < 1.0

    def test_very_different_string_no_match(self):
        result = normalize("xylophone")
        assert result.biomarker is None
        assert result.score == 0.0


class TestFalsePositiveProtection:
    """
    Regression: short aliases must NOT fuzzy-match unrelated text.
    This is the key safety test — "Patient Name" must never match sodium via "Na".
    """

    def test_patient_name_does_not_match_sodium(self):
        result = normalize("Patient Name")
        if result.biomarker is not None:
            assert result.biomarker.id != "sodium", (
                "REGRESSION: 'Patient Name' matched sodium via short alias 'Na'"
            )

    def test_random_text_no_match(self):
        for text in ["Doctor", "Hospital", "Date", "Age", "Sex", "Phone"]:
            result = normalize(text)
            assert result.biomarker is None or result.score < 0.8, (
                f"'{text}' should not match any biomarker"
            )

    def test_empty_string(self):
        result = normalize("")
        assert result.biomarker is None
        assert result.score == 0.0

    def test_whitespace_only(self):
        result = normalize("   ")
        assert result.biomarker is None
        assert result.score == 0.0
