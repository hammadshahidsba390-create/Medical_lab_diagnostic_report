"""
Synthetic lab report generator with ground truth.

Generates realistic lab report images and corresponding ground-truth JSON files
with known correct values, so accuracy can be measured exactly.

Usage:
    python -m tools.generate_reports --count 10 --out ../data/synthetic
    python -m tools.generate_reports --count 5 --out ../data/synthetic --seed 42
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from dataclasses import dataclass, asdict
from pathlib import Path

# Try to import Pillow — optional dependency
try:
    from PIL import Image, ImageDraw, ImageFont
    HAS_PIL = True
except ImportError:
    HAS_PIL = False


# ── Test definitions ──────────────────────────────────────────────────────────

@dataclass
class TestRow:
    name: str
    aliases: list[str]
    value: float
    unit: str
    ref_low: float
    ref_high: float
    flag: str  # low, normal, high


# Common blood test ranges (realistic)
TEST_DEFINITIONS = [
    {"name": "Hemoglobin", "aliases": ["Hemoglobin", "Hgb", "HGB", "Hb"], "unit": "g/dL", "low": 12.0, "high": 16.0},
    {"name": "Hematocrit", "aliases": ["Hematocrit", "HCT", "PCV"], "unit": "%", "low": 36.0, "high": 46.0},
    {"name": "WBC", "aliases": ["WBC", "White Blood Cells", "TLC", "Leucocytes"], "unit": "x10³/µL", "low": 4.5, "high": 11.0},
    {"name": "RBC", "aliases": ["RBC", "Red Blood Cells", "Erythrocytes"], "unit": "x10⁶/µL", "low": 4.0, "high": 5.5},
    {"name": "Platelets", "aliases": ["Platelets", "PLT", "Thrombocytes"], "unit": "x10³/µL", "low": 150.0, "high": 400.0},
    {"name": "MCV", "aliases": ["MCV", "Mean Corpuscular Volume"], "unit": "fL", "low": 80.0, "high": 100.0},
    {"name": "Fasting Blood Glucose", "aliases": ["Fasting Blood Glucose", "FBS", "Glucose Fasting", "FBG"], "unit": "mg/dL", "low": 70.0, "high": 100.0},
    {"name": "HbA1c", "aliases": ["HbA1c", "Hemoglobin A1c", "A1C", "Glycated Hemoglobin"], "unit": "%", "low": 4.0, "high": 5.6},
    {"name": "Creatinine", "aliases": ["Creatinine", "Creat", "S. Creatinine"], "unit": "mg/dL", "low": 0.6, "high": 1.2},
    {"name": "BUN", "aliases": ["BUN", "Blood Urea Nitrogen", "Urea"], "unit": "mg/dL", "low": 7.0, "high": 20.0},
    {"name": "eGFR", "aliases": ["eGFR", "GFR", "Estimated GFR"], "unit": "mL/min", "low": 60.0, "high": 120.0},
    {"name": "Sodium", "aliases": ["Sodium", "Na", "Na+"], "unit": "mEq/L", "low": 136.0, "high": 145.0},
    {"name": "Potassium", "aliases": ["Potassium", "K", "K+"], "unit": "mEq/L", "low": 3.5, "high": 5.0},
    {"name": "Total Cholesterol", "aliases": ["Total Cholesterol", "Cholesterol", "TC"], "unit": "mg/dL", "low": 0.0, "high": 200.0},
    {"name": "LDL Cholesterol", "aliases": ["LDL", "LDL Cholesterol", "LDL-C"], "unit": "mg/dL", "low": 0.0, "high": 100.0},
    {"name": "HDL Cholesterol", "aliases": ["HDL", "HDL Cholesterol", "HDL-C"], "unit": "mg/dL", "low": 40.0, "high": 60.0},
    {"name": "Triglycerides", "aliases": ["Triglycerides", "TG", "Trigs"], "unit": "mg/dL", "low": 0.0, "high": 150.0},
    {"name": "ALT", "aliases": ["ALT", "SGPT", "Alanine Aminotransferase"], "unit": "U/L", "low": 7.0, "high": 56.0},
    {"name": "AST", "aliases": ["AST", "SGOT", "Aspartate Aminotransferase"], "unit": "U/L", "low": 10.0, "high": 40.0},
    {"name": "Total Bilirubin", "aliases": ["Total Bilirubin", "Bilirubin", "T. Bil"], "unit": "mg/dL", "low": 0.1, "high": 1.2},
    {"name": "Albumin", "aliases": ["Albumin", "Alb"], "unit": "g/dL", "low": 3.5, "high": 5.5},
    {"name": "TSH", "aliases": ["TSH", "Thyroid Stimulating Hormone"], "unit": "mIU/L", "low": 0.4, "high": 4.0},
]

# Layout styles
LAYOUTS = ["grid", "list", "compact"]


def generate_value(low: float, high: float, rng: random.Random, abnormal_rate: float = 0.3) -> tuple[float, str]:
    """
    Generate a test value, with ~30% chance of being abnormal.
    When ref_low <= 0, low values are skipped (e.g. cholesterol cannot be negative).
    """
    r = high - low
    # Determine if "low" is possible: ref_low must be > 0
    can_be_low = low > 0.0

    if rng.random() < abnormal_rate:
        choice = rng.random()
        if can_be_low and choice < 0.5:
            # Low — strictly below low, strictly positive
            val = low - rng.uniform(r * 0.05 + 0.1, r * 0.4 + 0.1)
            val = round(max(low * 0.1 + 0.1, val), 1)
            # Safety: ensure it's strictly below low
            if val >= low:
                val = round(low - 0.1, 1)
            return val, "low"
        else:
            # High
            val = high + rng.uniform(r * 0.1 + 0.1, r * 0.5 + 0.5)
            return round(val, 1), "high"
    else:
        # Normal — strictly inside the range, not at boundary
        val = rng.uniform(low + 0.01, high - 0.01) if r > 0.02 else (low + high) / 2
        return round(val, 1), "normal"


def generate_report(rng: random.Random, layout: str | None = None) -> tuple[list[TestRow], str]:
    """Generate a synthetic report with ground truth."""
    # Pick 8-15 random tests
    num_tests = rng.randint(8, 15)
    selected = rng.sample(TEST_DEFINITIONS, min(num_tests, len(TEST_DEFINITIONS)))

    rows: list[TestRow] = []
    for test_def in selected:
        # Pick a random alias for the name
        alias = rng.choice(test_def["aliases"])
        value, flag = generate_value(test_def["low"], test_def["high"], rng)
        rows.append(TestRow(
            name=alias,
            aliases=test_def["aliases"],
            value=value,
            unit=test_def["unit"],
            ref_low=test_def["low"],
            ref_high=test_def["high"],
            flag=flag,
        ))

    layout_used = layout or rng.choice(LAYOUTS)
    return rows, layout_used


def render_report_image(rows: list[TestRow], layout: str, width: int = 800, rng: random.Random | None = None) -> Image.Image | None:
    """Render a synthetic report as an image (requires Pillow)."""
    if not HAS_PIL:
        return None

    # Image dimensions
    row_height = 32
    header_height = 100
    height = header_height + len(rows) * row_height + 60

    img = Image.new("RGB", (width, height), "#FFFFFF")
    draw = ImageDraw.Draw(img)

    # Try to use a real font, fall back to default
    try:
        font = ImageFont.truetype("arial.ttf", 14)
        font_bold = ImageFont.truetype("arialbd.ttf", 16)
        font_title = ImageFont.truetype("arialbd.ttf", 22)
    except (IOError, OSError):
        font = ImageFont.load_default()
        font_bold = font
        font_title = font

    # Header
    lab_name = (rng or random).choice(["City Medical Labs", "HealthFirst Diagnostics", "Central Pathology Lab"])
    draw.text((30, 20), lab_name, fill="#1a1a1a", font=font_title)
    draw.text((30, 50), "LABORATORY REPORT", fill="#555555", font=font_bold)
    draw.text((30, 72), f"Date: 2026-{(rng or random).randint(1,12):02d}-{(rng or random).randint(1,28):02d}", fill="#777777", font=font)

    # Column headers
    y = header_height
    draw.rectangle([20, y, width - 20, y + 28], fill="#f0f0f0")
    draw.text((30, y + 5), "Test Name", fill="#333333", font=font_bold)
    draw.text((300, y + 5), "Result", fill="#333333", font=font_bold)
    draw.text((440, y + 5), "Unit", fill="#333333", font=font_bold)
    draw.text((560, y + 5), "Reference Range", fill="#333333", font=font_bold)

    # Data rows
    for i, row in enumerate(rows):
        y = header_height + 30 + i * row_height
        bg_color = "#FFFFFF" if i % 2 == 0 else "#f9f9f9"
        draw.rectangle([20, y, width - 20, y + row_height], fill=bg_color)

        # Determine text color based on flag
        val_color = "#333333"
        if row.flag == "high":
            val_color = "#cc0000"
        elif row.flag == "low":
            val_color = "#0066cc"

        draw.text((30, y + 7), row.name, fill="#333333", font=font)
        draw.text((300, y + 7), str(row.value), fill=val_color, font=font_bold)
        draw.text((440, y + 7), row.unit, fill="#666666", font=font)
        range_str = f"{row.ref_low} - {row.ref_high}"
        draw.text((560, y + 7), range_str, fill="#666666", font=font)

    return img


def save_report(
    report_dir: Path,
    index: int,
    rows: list[TestRow],
    layout: str,
    rng: random.Random,
) -> None:
    """Save a synthetic report image and its ground-truth JSON."""
    report_dir.mkdir(parents=True, exist_ok=True)

    # Ground truth JSON
    ground_truth = {
        "report_index": index,
        "layout": layout,
        "rows": [asdict(r) for r in rows],
        "total": len(rows),
        "normal_count": sum(1 for r in rows if r.flag == "normal"),
        "low_count": sum(1 for r in rows if r.flag == "low"),
        "high_count": sum(1 for r in rows if r.flag == "high"),
    }

    gt_path = report_dir / f"report_{index:03d}_ground_truth.json"
    with open(gt_path, "w", encoding="utf-8") as f:
        json.dump(ground_truth, f, indent=2)

    # Image
    img = render_report_image(rows, layout, rng=rng)
    if img:
        img_path = report_dir / f"report_{index:03d}.png"
        img.save(str(img_path))
        print(f"  [+] Saved {img_path.name} and {gt_path.name}")
    else:
        print(f"  [+] Saved {gt_path.name} (Pillow not available — no image)")


def main():
    parser = argparse.ArgumentParser(description="Generate synthetic lab reports with ground truth")
    parser.add_argument("--count", type=int, default=10, help="Number of reports to generate")
    parser.add_argument("--out", type=str, default="../data/synthetic", help="Output directory")
    parser.add_argument("--seed", type=int, default=None, help="Random seed for reproducibility")
    args = parser.parse_args()

    seed = args.seed or 42
    rng = random.Random(seed)
    out_dir = Path(args.out)

    print(f"Generating {args.count} synthetic reports (seed={seed})...")

    for i in range(args.count):
        rows, layout = generate_report(rng)
        save_report(out_dir, i + 1, rows, layout, rng)

    print(f"\n[SUCCESS] Generated {args.count} reports in {out_dir}/")


if __name__ == "__main__":
    main()
