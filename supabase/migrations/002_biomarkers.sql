-- LabReport AI – Biomarkers table
-- Run in Supabase Dashboard → SQL editor → New query → Execute
CREATE TABLE IF NOT EXISTS biomarkers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT,
    description TEXT,
    source_url TEXT,
    aliases JSONB DEFAULT '[]'::jsonb
);

-- Optional: index for quick lookup by name or alias (jsonb_path_ops)
CREATE INDEX IF NOT EXISTS idx_biomarkers_name ON biomarkers (name);
CREATE INDEX IF NOT EXISTS idx_biomarkers_aliases ON biomarkers USING GIN (aliases jsonb_path_ops);

-- Insert a placeholder row to confirm table creation
INSERT INTO biomarkers (name, category, unit, description, source_url, aliases)
SELECT 'Placeholder', 'demo', '', 'Sample placeholder biomarker', '', '[]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM biomarkers LIMIT 1);

SELECT 'Biomarkers table migration completed' AS status;