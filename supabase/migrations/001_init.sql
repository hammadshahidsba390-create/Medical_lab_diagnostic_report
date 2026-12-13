-- LabReport AI — Database Migration
-- Run this SQL in Supabase Dashboard → SQL Editor → New Query → Run
-- This creates all tables needed for production authentication and data persistence.

-- ═══════════════════════════════════════════════════════════════════════════════
-- 1. Users table — stores registered accounts
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    consent_accepted_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 2. OTP codes table — stores verification codes with expiry
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS otp_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes (email, used);

-- Auto-cleanup expired OTP codes (older than 1 hour)
-- Run periodically or use Supabase Edge Function cron

-- ═══════════════════════════════════════════════════════════════════════════════
-- 3. Reports table — stores uploaded lab report metadata
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'needs_review', 'completed', 'failed', 'deleted')),
    extracted_rows JSONB DEFAULT '[]'::jsonb,
    results JSONB DEFAULT '[]'::jsonb,
    explanations JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_user ON reports (user_id, status);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports (created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 4. Feedback table — stores doctor feedback/checklist data
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_id UUID REFERENCES reports(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_user ON feedback (user_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 5. Row-Level Security (RLS) — Users can only access their own data
-- ═══════════════════════════════════════════════════════════════════════════════

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (our backend uses service_role key)
-- No additional policies needed since we use the service_role key
-- which has full access. If using anon key, add policies like:

-- CREATE POLICY "Users can read own data" ON users
--     FOR SELECT USING (auth.uid() = id);
-- CREATE POLICY "Users can read own reports" ON reports
--     FOR SELECT USING (auth.uid() = user_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 6. Seed admin user (password: Admin123!)
-- ═══════════════════════════════════════════════════════════════════════════════
-- NOTE: The backend will auto-create admin on first startup if not found.
-- This is just a fallback.

SELECT 'Migration complete! All tables created successfully.' AS status;
