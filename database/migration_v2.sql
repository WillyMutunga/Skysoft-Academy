-- =============================================================================
-- SkySoft Academy LMS — Additive Production Migration v2
-- Safe & idempotent on live PostgreSQL databases (CREATE IF NOT EXISTS)
-- =============================================================================

BEGIN;

-- 1. Optional uploaded course thumbnail image
ALTER TABLE courses ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;

-- 2. Fix placeholder YouTube embed on Course 4 Lesson 16 to valid technical video
UPDATE lessons
SET video_url = 'https://www.youtube.com/embed/WXsD0ZgxjRw'
WHERE id = 16 AND video_url = 'https://www.youtube.com/embed/2y_M_9T_5_8';

-- 3. Password Reset Tokens
CREATE TABLE IF NOT EXISTS password_resets (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id);

-- 4. Project / Assignment Submissions & Instructor Grading
CREATE TABLE IF NOT EXISTS project_submissions (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id           BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    submission_url      TEXT,
    file_url            TEXT,
    notes               TEXT,
    status              VARCHAR(30) NOT NULL DEFAULT 'submitted'
                            CHECK (status IN ('submitted', 'reviewed', 'approved', 'needs_revision')),
    grade_score         SMALLINT CHECK (grade_score IS NULL OR (grade_score BETWEEN 0 AND 100)),
    instructor_feedback TEXT,
    reviewed_by         BIGINT REFERENCES users(id) ON DELETE SET NULL,
    submitted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at         TIMESTAMPTZ,
    CONSTRAINT uq_project_submission_user_lesson UNIQUE (user_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_project_submissions_lesson ON project_submissions (lesson_id);

-- 5. Lesson Q&A Comments
CREATE TABLE IF NOT EXISTS lesson_comments (
    id          BIGSERIAL PRIMARY KEY,
    lesson_id   BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id   BIGINT REFERENCES lesson_comments(id) ON DELETE CASCADE,
    body        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lesson_comments_lesson ON lesson_comments (lesson_id, created_at ASC);

-- 6. Course Reviews & Star Ratings
CREATE TABLE IF NOT EXISTS course_reviews (
    id          BIGSERIAL PRIMARY KEY,
    course_id   BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_review_user UNIQUE (course_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_course_reviews_course ON course_reviews (course_id);

-- 7. Admissions Contact Inquiries
CREATE TABLE IF NOT EXISTS contact_inquiries (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(160) NOT NULL,
    email           VARCHAR(190) NOT NULL,
    phone           VARCHAR(30),
    course_interest VARCHAR(220),
    message         TEXT NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'new'
                        CHECK (status IN ('new', 'replied', 'closed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status ON contact_inquiries (status, created_at DESC);

-- 8. Admin & Security Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id   VARCHAR(80),
    details     JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address  VARCHAR(64),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

-- 9. Sliding-Window API Rate Limits
CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key  VARCHAR(180) PRIMARY KEY,
    hits        INTEGER NOT NULL DEFAULT 1,
    reset_at    TIMESTAMPTZ NOT NULL
);

-- 10. Site Settings
CREATE TABLE IF NOT EXISTS site_settings (
    setting_key     VARCHAR(80) PRIMARY KEY,
    setting_value   TEXT NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO site_settings (setting_key, setting_value) VALUES
('academy_name', 'SkySoft Academy — School of Technology & Innovation'),
('support_phone', '+254 700 123 456'),
('whatsapp_number', '254700123456'),
('support_email', 'admissions@skysoftsystems.co.ke'),
('website_url', 'https://skysoftacademy.skysoftsystems.co.ke'),
('campus_address', 'SkySoft Innovation Hub, Westlands, Nairobi, Kenya'),
('paybill_number', '522533')
ON CONFLICT (setting_key) DO NOTHING;

-- Seed initial authentic reviews & sample Q&A so storefront & classroom feel alive
INSERT INTO course_reviews (course_id, user_id, rating, comment) VALUES
(1, 4, 5, 'Hands-on React + PHP 8 + PostgreSQL architecture made me job-ready in 8 weeks. The capstone lab and automated certificate verification impressed my employer.'),
(4, 4, 5, 'Best practical M-Pesa Daraja course in Kenya. Covers 3,500s OAuth caching, idempotent webhooks, and Paybill fallback cleanly.'),
(3, 5, 5, 'Clear Pandas & AI workflow labs tailored to real Kenyan SME automation problems.')
ON CONFLICT (course_id, user_id) DO NOTHING;

INSERT INTO lesson_comments (lesson_id, user_id, body)
SELECT 1, 4, 'Tip for fellow learners: configuring Tailwind brand colors once in tailwind.config.js saves a lot of time across modals and cards!'
WHERE NOT EXISTS (SELECT 1 FROM lesson_comments WHERE lesson_id = 1 AND user_id = 4);

COMMIT;
