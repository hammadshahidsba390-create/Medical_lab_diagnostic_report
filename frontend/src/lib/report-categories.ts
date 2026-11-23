export const REPORT_CATEGORIES = [
  { id: "auto", label: "Auto-detect (Any report)", detail: "Automatic recognition for any lab report or unknown panel" },
  { id: "blood", label: "Blood count", detail: "CBC, red cells, white cells" },
  { id: "urine", label: "Urinalysis", detail: "Urine chemistry and microscopy" },
  { id: "metabolic", label: "Metabolic", detail: "Glucose and chemistry panels" },
  { id: "lipid", label: "Lipid profile", detail: "Cholesterol and triglycerides" },
  { id: "liver", label: "Liver panel", detail: "ALT, AST and liver markers" },
  { id: "thyroid", label: "Thyroid panel", detail: "TSH, T3 and T4" },
  { id: "kidney", label: "Kidney panel", detail: "Creatinine, BUN and eGFR" },
  { id: "electrolytes", label: "Electrolytes", detail: "Sodium, potassium and more" },
  { id: "cardiac", label: "Cardiac markers", detail: "Troponin and related markers" },
  { id: "coagulation", label: "Coagulation", detail: "Clotting and D-dimer tests" },
] as const;

export type ReportCategoryId = (typeof REPORT_CATEGORIES)[number]["id"];

export function isReportCategoryId(value: string | null | undefined): value is ReportCategoryId {
  return REPORT_CATEGORIES.some((category) => category.id === value);
}

export function normalizeCategoryId(value: string | null | undefined): ReportCategoryId {
  if (!value) return "auto";
  const lower = value.toLowerCase().trim();
  if (lower === "cbc" || lower === "blood" || lower === "blood count") return "blood";
  if (lower === "urinalysis" || lower === "urine" || lower === "urine test") return "urine";
  if (isReportCategoryId(lower)) return lower;
  return "auto";
}

export function reportCategoryLabel(value: string | null | undefined): string {
  const norm = normalizeCategoryId(value);
  return REPORT_CATEGORIES.find((category) => category.id === norm)?.label ?? "Laboratory report";
}
