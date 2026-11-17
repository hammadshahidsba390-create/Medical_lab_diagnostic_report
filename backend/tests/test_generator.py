"""
Tests for the synthetic report generator.

Verifies reproducibility (same seed → same output) and that ground-truth
flags agree with the rule engine.
"""

import random
from tools.generate_reports import generate_report, generate_value, TestRow
from app.rules import flag_value


class TestGenerateValue:
    def test_normal_value_in_range(self):
        rng = random.Random(42)
        # Generate many values — normals must be in range
        for _ in range(100):
            val, flag = generate_value(4.0, 10.0, rng, abnormal_rate=0.0)
            assert 4.0 <= val <= 10.0, f"Normal value {val} outside range 4-10"
            assert flag == "normal"

    def test_abnormal_values_exist(self):
        rng = random.Random(42)
        flags = []
        for _ in range(200):
            _, flag = generate_value(4.0, 10.0, rng, abnormal_rate=0.5)
            flags.append(flag)
        assert "low" in flags, "Expected some low values"
        assert "high" in flags, "Expected some high values"
        assert "normal" in flags, "Expected some normal values"


class TestGenerateReport:
    def test_reproducibility(self):
        """Same seed must produce the same report."""
        rows1, layout1 = generate_report(random.Random(123))
        rows2, layout2 = generate_report(random.Random(123))

        assert layout1 == layout2
        assert len(rows1) == len(rows2)
        for r1, r2 in zip(rows1, rows2):
            assert r1.name == r2.name
            assert r1.value == r2.value
            assert r1.flag == r2.flag

    def test_report_has_rows(self):
        rows, layout = generate_report(random.Random(42))
        assert 8 <= len(rows) <= 15
        assert layout in ["grid", "list", "compact"]


class TestGroundTruthMatchesRuleEngine:
    """
    The critical test: ground-truth flags must agree with the rule engine.
    This proves the generator and the engine are consistent.
    """

    def test_ground_truth_flags(self):
        rng = random.Random(99)
        for _ in range(20):  # Generate 20 reports
            rows, _ = generate_report(rng)
            for row in rows:
                range_text = f"{row.ref_low} - {row.ref_high}"
                flag, _, _, _ = flag_value(str(row.value), range_text)
                assert flag.value == row.flag, (
                    f"Ground truth says {row.flag} but rule engine says {flag.value} "
                    f"for {row.name}={row.value} in {range_text}"
                )
