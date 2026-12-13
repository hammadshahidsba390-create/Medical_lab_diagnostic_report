-- Store the selected panel and later refine it from confirmed biomarkers.
ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS report_category TEXT NOT NULL DEFAULT 'other';

CREATE INDEX IF NOT EXISTS idx_reports_category
    ON reports (user_id, report_category, created_at DESC);
