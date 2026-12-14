-- =============================================================================
-- SkySoft Academy — School of Technology & Innovation
-- Powered by SkySoft Systems
-- PostgreSQL Complete Normalized Schema & Seed Data
-- =============================================================================

BEGIN;

-- Drop existing tables in dependency order for idempotent setup
DROP TABLE IF EXISTS certificates CASCADE;
DROP TABLE IF EXISTS mpesa_transactions CASCADE;
DROP TABLE IF EXISTS mpesa_tokens CASCADE;
DROP TABLE IF EXISTS quiz_attempts CASCADE;
DROP TABLE IF EXISTS lesson_progress CASCADE;
DROP TABLE IF EXISTS enrollments CASCADE;
DROP TABLE IF EXISTS quiz_questions CASCADE;
DROP TABLE IF EXISTS lesson_resources CASCADE;
DROP TABLE IF EXISTS lessons CASCADE;
DROP TABLE IF EXISTS modules CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Trigger function to automatically maintain updated_at timestamps
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 1. USERS & ROLE-BASED ACCESS CONTROL
-- =============================================================================
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(160) NOT NULL,
    email           VARCHAR(190) NOT NULL,
    phone           VARCHAR(20),
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'student'
                        CHECK (role IN ('student', 'instructor', 'admin')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_phone ON users (phone);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 2. COURSES
-- =============================================================================
CREATE TABLE courses (
    id                  BIGSERIAL PRIMARY KEY,
    slug                VARCHAR(160) NOT NULL UNIQUE,
    code                VARCHAR(32) NOT NULL UNIQUE,
    title               VARCHAR(220) NOT NULL,
    track               VARCHAR(100) NOT NULL CHECK (track IN (
                            'Full-Stack Web Development',
                            'Networking & Cybersecurity',
                            'Python & AI Automation',
                            'M-Pesa & API Integration',
                            'Cloud & DevOps',
                            'IT Support'
                        )),
    short_description   TEXT NOT NULL,
    description         TEXT NOT NULL,
    outcomes            JSONB NOT NULL DEFAULT '[]'::jsonb,
    study_modes         JSONB NOT NULL DEFAULT '["Day", "Evening", "Weekend", "Online", "Physical"]'::jsonb,
    duration_weeks      SMALLINT NOT NULL CHECK (duration_weeks BETWEEN 1 AND 52),
    duration_label      VARCHAR(60) NOT NULL,
    fee_kes             INTEGER NOT NULL CHECK (fee_kes >= 0),
    level               VARCHAR(40) NOT NULL DEFAULT 'Beginner to Intermediate',
    certificate_title   VARCHAR(200) NOT NULL DEFAULT 'Certificate of Competence',
    thumbnail_url       TEXT,
    instructor_id       BIGINT REFERENCES users(id) ON DELETE SET NULL,
    is_published        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courses_track ON courses (track);
CREATE INDEX idx_courses_published ON courses (is_published);
CREATE INDEX idx_courses_fee ON courses (fee_kes);
CREATE INDEX idx_courses_instructor ON courses (instructor_id);

CREATE TRIGGER trg_courses_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 3. MODULES
-- =============================================================================
CREATE TABLE modules (
    id                  BIGSERIAL PRIMARY KEY,
    course_id           BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title               VARCHAR(220) NOT NULL,
    description         TEXT,
    sort_order          SMALLINT NOT NULL DEFAULT 1,
    pass_score_percent  SMALLINT NOT NULL DEFAULT 70 CHECK (pass_score_percent BETWEEN 1 AND 100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_modules_course_order ON modules (course_id, sort_order);

-- =============================================================================
-- 4. LESSONS
-- =============================================================================
CREATE TABLE lessons (
    id                  BIGSERIAL PRIMARY KEY,
    module_id           BIGINT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    title               VARCHAR(220) NOT NULL,
    content_type        VARCHAR(20) NOT NULL DEFAULT 'video'
                            CHECK (content_type IN ('video', 'reading', 'project')),
    video_url           TEXT,
    reading_markdown    TEXT NOT NULL,
    duration_minutes    SMALLINT NOT NULL DEFAULT 25 CHECK (duration_minutes > 0),
    sort_order          SMALLINT NOT NULL DEFAULT 1,
    is_free_preview     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lessons_module_order ON lessons (module_id, sort_order);

-- =============================================================================
-- 5. LESSON DOWNLOADABLE RESOURCES
-- =============================================================================
CREATE TABLE lesson_resources (
    id                  BIGSERIAL PRIMARY KEY,
    lesson_id           BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    title               VARCHAR(200) NOT NULL,
    file_url            TEXT NOT NULL,
    file_type           VARCHAR(30) NOT NULL DEFAULT 'PDF',
    file_size_label     VARCHAR(30) NOT NULL DEFAULT '1.2 MB',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lesson_resources_lesson ON lesson_resources (lesson_id);

-- =============================================================================
-- 6. MODULE QUIZ QUESTIONS (MCQ)
-- =============================================================================
CREATE TABLE quiz_questions (
    id                      BIGSERIAL PRIMARY KEY,
    module_id               BIGINT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    question_text           TEXT NOT NULL,
    options                 JSONB NOT NULL,
    correct_option_index    SMALLINT NOT NULL CHECK (correct_option_index >= 0),
    explanation             TEXT,
    sort_order              SMALLINT NOT NULL DEFAULT 1
);

CREATE INDEX idx_quiz_questions_module ON quiz_questions (module_id, sort_order);

-- =============================================================================
-- 7. ENROLLMENTS
-- =============================================================================
CREATE TABLE enrollments (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id           BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    study_mode          VARCHAR(60) NOT NULL DEFAULT 'Evening (Online)',
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'active', 'revoked', 'completed')),
    access_source       VARCHAR(30) NOT NULL DEFAULT 'mpesa'
                            CHECK (access_source IN ('mpesa', 'manual_paybill', 'admin_grant')),
    progress_percent    SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    enrolled_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_enrollments_user_course UNIQUE (user_id, course_id)
);

CREATE INDEX idx_enrollments_user ON enrollments (user_id);
CREATE INDEX idx_enrollments_course ON enrollments (course_id);
CREATE INDEX idx_enrollments_status ON enrollments (status);

CREATE TRIGGER trg_enrollments_updated_at
    BEFORE UPDATE ON enrollments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 8. LESSON PROGRESS
-- =============================================================================
CREATE TABLE lesson_progress (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id           BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    is_completed        BOOLEAN NOT NULL DEFAULT TRUE,
    completed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lesson_progress_user_lesson UNIQUE (user_id, lesson_id)
);

CREATE INDEX idx_lesson_progress_user ON lesson_progress (user_id);

-- =============================================================================
-- 9. QUIZ ATTEMPTS
-- =============================================================================
CREATE TABLE quiz_attempts (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_id           BIGINT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    score_percent       SMALLINT NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
    correct_count       SMALLINT NOT NULL DEFAULT 0,
    total_questions     SMALLINT NOT NULL DEFAULT 0,
    passed              BOOLEAN NOT NULL DEFAULT FALSE,
    answers             JSONB NOT NULL DEFAULT '{}'::jsonb,
    attempted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quiz_attempts_user_module ON quiz_attempts (user_id, module_id, attempted_at DESC);

-- =============================================================================
-- 10. M-PESA DARAJA TRANSACTIONS LEDGER
-- =============================================================================
CREATE TABLE mpesa_transactions (
    id                      BIGSERIAL PRIMARY KEY,
    user_id                 BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    course_id               BIGINT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    enrollment_id           BIGINT REFERENCES enrollments(id) ON DELETE SET NULL,
    phone_number            VARCHAR(20) NOT NULL,
    amount_kes              INTEGER NOT NULL CHECK (amount_kes > 0),
    study_mode              VARCHAR(60) NOT NULL DEFAULT 'Evening (Online)',
    payment_method          VARCHAR(30) NOT NULL DEFAULT 'stk_push'
                                CHECK (payment_method IN ('stk_push', 'manual_paybill')),
    merchant_request_id     VARCHAR(120),
    checkout_request_id     VARCHAR(120) UNIQUE,
    mpesa_receipt_number    VARCHAR(64),
    account_reference       VARCHAR(64) NOT NULL,
    result_code             INTEGER,
    result_desc             TEXT,
    transaction_date        VARCHAR(32),
    status                  VARCHAR(30) NOT NULL DEFAULT 'pending'
                                CHECK (status IN (
                                    'pending',
                                    'completed',
                                    'failed',
                                    'cancelled',
                                    'timeout',
                                    'pending_verification'
                                )),
    raw_callback_payload    JSONB,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Strict unique index on non-null M-Pesa receipt numbers for idempotent callback handling
CREATE UNIQUE INDEX uq_mpesa_receipt_number
    ON mpesa_transactions (mpesa_receipt_number)
    WHERE mpesa_receipt_number IS NOT NULL;

CREATE INDEX idx_mpesa_transactions_user ON mpesa_transactions (user_id);
CREATE INDEX idx_mpesa_transactions_status ON mpesa_transactions (status);
CREATE INDEX idx_mpesa_transactions_created ON mpesa_transactions (created_at DESC);

CREATE TRIGGER trg_mpesa_transactions_updated_at
    BEFORE UPDATE ON mpesa_transactions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 11. M-PESA OAUTH TOKEN CACHE (3,500-second TTL)
-- =============================================================================
CREATE TABLE mpesa_tokens (
    id              BIGSERIAL PRIMARY KEY,
    environment     VARCHAR(20) NOT NULL UNIQUE,
    access_token    TEXT NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 12. CERTIFICATES OF COMPETENCE
-- =============================================================================
CREATE TABLE certificates (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    course_id           BIGINT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    certificate_code    VARCHAR(64) NOT NULL UNIQUE,
    verification_hash   CHAR(64) NOT NULL UNIQUE,
    issued_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata            JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT uq_certificates_user_course UNIQUE (user_id, course_id)
);

CREATE INDEX idx_certificates_code ON certificates (certificate_code);

-- =============================================================================
-- SEED DATA
-- Default password for all seeded demo accounts: Password123!
-- =============================================================================
INSERT INTO users (id, full_name, email, phone, password_hash, role) VALUES
(1, 'Eng. Samuel Kariuki', 'admin@skysoftacademy.ac.ke', '254711000100', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'admin'),
(2, 'Grace Wanjiku MSc', 'grace.wanjiku@skysoftacademy.ac.ke', '254722100200', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'instructor'),
(3, 'David Ochieng CISSP', 'david.ochieng@skysoftacademy.ac.ke', '254733200300', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'instructor'),
(4, 'Brian Mwangi', 'brian.mwangi@student.skysoftacademy.ac.ke', '254712345678', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'student'),
(5, 'Amina Hassan', 'amina.hassan@student.skysoftacademy.ac.ke', '254798765432', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'student'),
(6, 'Kevin Kiprop', 'kevin.kiprop@student.skysoftacademy.ac.ke', '254112233445', '$2y$10$u2rEc3L6.m7E9JdIg6SOK.s5QbVaTycPBYmA1SzbesriWMTxIcMcG', 'student');

-- =============================================================================
-- 6 PRACTICAL SKYSOFT ACADEMY SHORT COURSES
-- =============================================================================
INSERT INTO courses (
    id, slug, code, title, track, short_description, description, outcomes,
    study_modes, duration_weeks, duration_label, fee_kes, level, instructor_id, is_published
) VALUES
(
    1,
    'full-stack-web-development-react-php',
    'SSA-FSWD-101',
    'Full-Stack Web Development (React & PHP)',
    'Full-Stack Web Development',
    'Build production-ready web platforms with React, Tailwind CSS, PHP 8 REST APIs, and PostgreSQL databases.',
    'An intensive, project-driven short course designed for aspiring software engineers across East Africa. You will architect modern React frontends, engineer secure PHP 8 RESTful APIs using PDO and JWT authentication, design normalized PostgreSQL schemas, and deploy a full e-commerce and portal application.',
    '["Build responsive single-page applications using React 18, Hooks, Router, and Tailwind CSS", "Design and develop secure PHP 8+ RESTful APIs with PDO prepared statements and JWT RBAC", "Model relational PostgreSQL databases with foreign keys, indexes, and transactional integrity", "Deploy full-stack applications to Linux VPS and cloud environments with SSL & CI/CD"]'::jsonb,
    '["Day (Physical)", "Evening (Online)", "Weekend (Hybrid)", "Self-Paced Online"]'::jsonb,
    8,
    '8 Weeks',
    18500,
    'Beginner to Intermediate',
    2,
    TRUE
),
(
    2,
    'networking-cybersecurity-fundamentals',
    'SSA-NETSEC-102',
    'Networking & Cybersecurity Fundamentals',
    'Networking & Cybersecurity',
    'Master TCP/IP enterprise networking, VLAN routing, Linux hardening, firewall policy design, and ethical vulnerability auditing.',
    'Prepare for real-world network administration and SOC analyst roles. Learners configure routers, switches, DNS/DHCP, VPN tunnels, Wireshark packet inspection, OWASP Top 10 defenses, and Linux firewalling through structured hands-on labs.',
    '["Design IPv4/IPv6 subnetting schemes, VLAN segmentation, and enterprise routing tables", "Analyze live network traffic using Wireshark and diagnose latency or intrusion anomalies", "Harden Linux servers, configure UFW/iptables firewalls, SSH keys, and TLS certificates", "Perform ethical vulnerability scans and mitigate OWASP Top 10 web application risks"]'::jsonb,
    '["Day (Physical)", "Evening (Online)", "Weekend (Physical Lab)"]'::jsonb,
    6,
    '6 Weeks',
    16000,
    'Beginner to Intermediate',
    3,
    TRUE
),
(
    3,
    'python-data-science-ai-automation',
    'SSA-PYAI-103',
    'Python, Data Science & AI Automation',
    'Python & AI Automation',
    'Automate business workflows, analyze datasets with Pandas, build ML models, and integrate AI agents into enterprise pipelines.',
    'Transform raw data into actionable business intelligence and autonomous software workflows. Covers Python engineering fundamentals, Pandas & NumPy analytics, Scikit-Learn predictive modeling, and practical LLM API workflow automation.',
    '["Write clean, modular Python 3 scripts for data ingestion, API automation, and reporting", "Clean, transform, and visualize business datasets using Pandas, NumPy, and Matplotlib", "Train and evaluate supervised machine learning models with Scikit-Learn", "Build practical AI automation agents with structured tool calling and document pipelines"]'::jsonb,
    '["Evening (Online)", "Weekend (Hybrid)", "Day (Physical)"]'::jsonb,
    8,
    '8 Weeks',
    20000,
    'Intermediate',
    2,
    TRUE
),
(
    4,
    'mpesa-daraja-rest-api-integration',
    'SSA-MPESA-104',
    'M-Pesa Daraja & REST API Integration',
    'M-Pesa & API Integration',
    'Engineer bulletproof Safaricom Daraja STK Push, C2B/B2C payments, OAuth token caching, and idempotent callback webhooks.',
    'The premier fintech engineering short course in Kenya. Build real-time mobile money payment systems using Safaricom Daraja APIs: Lipa Na M-Pesa Online (STK Push), transaction status queries, duplicate-proof webhook reconciliation, and ledger auditing.',
    '["Implement Safaricom Daraja OAuth token lifecycle with 3,500-second server-side caching", "Normalize East African MSISDN phone formats (2547XXXXXXXX / 2541XXXXXXXX) reliably", "Build idempotent webhook listeners enforcing unique MpesaReceiptNumber constraints", "Implement frontend polling fallbacks, Paybill reconciliation, and automated receipt generation"]'::jsonb,
    '["Evening (Online)", "Weekend (Online)", "Day (Physical)"]'::jsonb,
    4,
    '4 Weeks',
    12500,
    'Intermediate',
    2,
    TRUE
),
(
    5,
    'cloud-computing-devops',
    'SSA-CLOUD-105',
    'Cloud Computing & DevOps',
    'Cloud & DevOps',
    'Containerize apps with Docker, automate pipelines with GitHub Actions, provision cloud infrastructure, and monitor production uptime.',
    'Bridge software development and reliable production operations. Gain hands-on mastery over Linux administration, Docker & Docker Compose, Nginx reverse proxies, CI/CD pipelines, Infrastructure as Code, and cloud observability.',
    '["Containerize multi-tier applications with Docker multi-stage builds and Docker Compose", "Configure Nginx reverse proxies, HTTPS/TLS automation, and zero-downtime deployments", "Build automated CI/CD testing and deployment workflows with GitHub Actions", "Monitor server health, logs, backups, and automated alerting on AWS/GCP/Linux VPS"]'::jsonb,
    '["Evening (Online)", "Weekend (Hybrid)"]'::jsonb,
    6,
    '6 Weeks',
    19000,
    'Intermediate',
    3,
    TRUE
),
(
    6,
    'computer-maintenance-it-support',
    'SSA-ITSUP-106',
    'Computer Maintenance & IT Support',
    'IT Support',
    'Diagnose hardware faults, deploy Windows & Linux workstations, manage Active Directory & backups, and deliver SLA helpdesk support.',
    'A practical, career-ready foundation for IT Support Technicians and Systems Administrators. Covers PC hardware assembly, BIOS/UEFI diagnostics, OS deployment, printer/LAN troubleshooting, endpoint security, and enterprise ticketing workflows.',
    '["Assemble, upgrade, and diagnose desktop and laptop hardware components safely", "Install, partition, image, and troubleshoot Windows 11 and Ubuntu Linux workstations", "Configure office LAN/Wi-Fi printers, shared folders, and automated cloud/local backups", "Apply ITIL helpdesk ticketing workflows and resolve common user security incidents"]'::jsonb,
    '["Day (Physical)", "Weekend (Physical Lab)", "Evening (Hybrid)"]'::jsonb,
    4,
    '4 Weeks',
    10500,
    'Beginner',
    3,
    TRUE
);

-- =============================================================================
-- MODULES (15 Modules across the 6 Courses: 2–3 per course)
-- =============================================================================
INSERT INTO modules (id, course_id, title, description, sort_order, pass_score_percent) VALUES
-- Course 1: Full-Stack Web Development (3 modules)
(1, 1, 'Module 1: Modern React & Tailwind Architecture', 'Component composition, React Router navigation, state hooks, and institutional UI styling.', 1, 70),
(2, 1, 'Module 2: PHP 8 REST APIs & PostgreSQL Modeling', 'MVC routing, PDO prepared statements, relational foreign keys, and JWT role-based access control.', 2, 70),
(3, 1, 'Module 3: Full-Stack Integration & Production Deployment', 'Connecting SPA frontends to REST APIs, CORS hardening, environment management, and deployment.', 3, 70),

-- Course 2: Networking & Cybersecurity (3 modules)
(4, 2, 'Module 1: TCP/IP, Subnetting & Enterprise Switching', 'OSI model in practice, CIDR subnetting, VLAN trunking, and DNS/DHCP services.', 1, 70),
(5, 2, 'Module 2: Linux Server Hardening & Firewalls', 'SSH key authentication, UFW/iptables rule design, TLS certificates, and audit logging.', 2, 70),
(6, 2, 'Module 3: Traffic Analysis & OWASP Defense', 'Wireshark packet forensics, SQLi/XSS prevention, and incident response playbooks.', 3, 70),

-- Course 3: Python, Data Science & AI Automation (3 modules)
(7, 3, 'Module 1: Python Engineering & Workflow Automation', 'Virtual environments, typing, HTTP APIs, CSV/Excel automation, and scheduled scripts.', 1, 70),
(8, 3, 'Module 2: Data Analytics with Pandas & Scikit-Learn', 'Data cleaning, cohort aggregations, feature engineering, and regression/classification models.', 2, 70),
(9, 3, 'Module 3: AI Agents & Document Pipeline Automation', 'Prompt engineering, JSON schema outputs, RAG fundamentals, and automated reporting.', 3, 70),

-- Course 4: M-Pesa Daraja & REST API Integration (2 modules)
(10, 4, 'Module 1: Daraja OAuth, Token Caching & STK Push', 'Generating Consumer credentials, caching 3,500s Bearer tokens, and triggering Lipa Na M-Pesa STK Push.', 1, 70),
(11, 4, 'Module 2: Idempotent Webhooks, Polling & Reconciliation', 'Handling Daraja callbacks safely, enforcing unique MpesaReceiptNumber, and building Paybill fallbacks.', 2, 70),

-- Course 5: Cloud Computing & DevOps (2 modules)
(12, 5, 'Module 1: Docker Containers & Reverse Proxy Architecture', 'Writing lean Dockerfiles, multi-service Docker Compose stacks, and Nginx TLS termination.', 1, 70),
(13, 5, 'Module 2: CI/CD Pipelines & Cloud Observability', 'Automated build/test pipelines in GitHub Actions, backups, metrics, and uptime alerting.', 2, 70),

-- Course 6: Computer Maintenance & IT Support (2 modules)
(14, 6, 'Module 1: Hardware Diagnostics & OS Deployment', 'Motherboard, RAM, NVMe diagnostics, UEFI boot recovery, and Windows/Linux imaging.', 1, 70),
(15, 6, 'Module 2: Office Networking, Backups & Helpdesk SLA', 'SOHO routers, shared printers, 3-2-1 backup strategy, and ITIL incident resolution.', 2, 70);

-- =============================================================================
-- LESSONS (32 Rich Lessons across all 15 modules)
-- =============================================================================
INSERT INTO lessons (id, module_id, title, content_type, video_url, reading_markdown, duration_minutes, sort_order, is_free_preview) VALUES
-- Course 1 / Module 1
(1, 1, 'Designing Component Hierarchies & Design Tokens in React', 'video', 'https://www.youtube.com/embed/SqcY0GlETPk',
E'## Component Architecture & Design Systems\n\nIn production React applications, UI consistency starts with clear component boundaries and semantic design tokens.\n\n### Key Concepts\n- **Single Responsibility**: Keep presentational cards, modals, and badges separate from data-fetching containers.\n- **Tailwind Design Tokens**: Map institutional brand colors (`#0033CC` Royal Blue, `#0B1F51` Deep Navy, `#D32F2F` Crimson Red, `#FACC15` Gold) in `tailwind.config.js` so every button and badge remains uniform.\n- **Mobile-First Grids**: Start with `grid-cols-1`, progressively expanding with `md:grid-cols-2` and `lg:grid-cols-3`.\n\n### Practical Checklist\n1. Define reusable `<Button>`, `<Badge>`, and `<CourseCard>` primitives.\n2. Ensure contrast ratios exceed WCAG AA (4.5:1) for light backgrounds.\n3. Avoid prop drilling by using React Context for Auth state.', 28, 1, TRUE),

(2, 1, 'Client-Side Routing & Protected Route Guards', 'reading', NULL,
E'## Protected Routing with React Router v6\n\nA multi-role Learning Management System must cleanly separate public catalog pages from authenticated Student and Admin portals.\n\n### Route Guard Pattern\n```jsx\nexport function ProtectedRoute({ allowedRoles, children }) {\n  const { user, loading } = useAuth();\n  if (loading) return <LoadingSpinner />;\n  if (!user) return <Navigate to="/login" replace />;\n  if (allowedRoles && !allowedRoles.includes(user.role)) {\n    return <Navigate to="/dashboard" replace />;\n  }\n  return children;\n}\n```\n\nAlways enforce authorization **on the backend API as well**—frontend route guards only improve UX and never replace server-side RBAC.', 22, 2, FALSE),

-- Course 1 / Module 2
(3, 2, 'Building Clean PHP 8 REST Controllers with PDO', 'video', 'https://www.youtube.com/embed/BUCiSSyIGGU',
E'## PHP 8+ Clean MVC & PDO Prepared Statements\n\nPHP 8 introduces union types, constructor property promotion, and `match` expressions that make backend APIs concise and strict.\n\n### Preventing SQL Injection\nNever interpolate request variables into SQL strings. Always use parameterized PDO statements:\n```php\n$stmt = $pdo->prepare("SELECT id, title, fee_kes FROM courses WHERE slug = :slug AND is_published = TRUE");\n$stmt->execute([":slug" => $slug]);\n$course = $stmt->fetch(PDO::FETCH_ASSOC);\n```\n\n### PostgreSQL Advantages\nPostgreSQL enforces strict data types, partial unique indexes (`WHERE mpesa_receipt_number IS NOT NULL`), and native `JSONB` columns for flexible course metadata.', 35, 1, FALSE),

(4, 2, 'Stateless JWT Authentication & Role-Based Access Control', 'reading', NULL,
E'## Implementing HS256 JWT Auth in PHP\n\nJSON Web Tokens consist of three Base64URL-encoded segments: `Header.Payload.Signature`.\n\n### Security Essentials\n- Sign tokens using `hash_hmac("sha256", "$header.$payload", $secret, true)`.\n- Verify signatures with `hash_equals()` to prevent timing side-channel attacks.\n- Always inspect the `exp` claim and store user passwords using `password_hash($pw, PASSWORD_BCRYPT)`.\n- Validate roles (`student`, `instructor`, `admin`) via middleware before executing protected controller methods.', 25, 2, FALSE),

-- Course 1 / Module 3
(5, 3, 'Capstone Lab: Connecting React Checkout to PHP REST APIs', 'project', 'https://www.youtube.com/embed/bMknfKXIFA8',
E'## Capstone Integration Checklist\n\nIn this capstone project, you will wire a complete catalog, authentication flow, and course enrollment checkout.\n\n### Steps\n1. Configure `VITE_API_BASE_URL` in `.env`.\n2. Attach `Authorization: Bearer <token>` headers automatically in an API client wrapper.\n3. Handle HTTP `401 Unauthorized` globally by clearing stale tokens and redirecting to `/login`.\n4. Run `npm run build` and deploy static assets behind Nginx alongside PHP-FPM.', 40, 1, FALSE),

-- Course 2 / Module 1
(6, 4, 'IPv4 CIDR Subnetting & Enterprise VLAN Segmentation', 'video', 'https://www.youtube.com/embed/qiQR5rTSshw',
E'## Mastering CIDR & VLANs\n\nSegmenting corporate networks into isolated broadcast domains (Staff, Guest Wi-Fi, Servers, VoIP) reduces lateral movement during a security breach.\n\n### Quick Subnetting Reference\n| Prefix | Subnet Mask | Usable Hosts |\n|---|---|---|\n| `/24` | 255.255.255.0 | 254 |\n| `/25` | 255.255.255.128 | 126 |\n| `/26` | 255.255.255.192 | 62 |\n| `/30` | 255.255.255.252 | 2 (Point-to-Point) |\n\nAlways separate management VLANs from untrusted user networks and enforce 802.1Q trunk pruning.', 30, 1, TRUE),

(7, 4, 'Enterprise DNS, DHCP & Routing Diagnostics', 'reading', NULL,
E'## Troubleshooting Core Network Services\n\nWhen users report "No Internet," follow a bottom-up OSI checklist:\n1. **Layer 1/2**: Check link LEDs, VLAN assignment, and ARP table (`arp -a`).\n2. **Layer 3**: Verify IP lease and default gateway (`ipconfig /all` or `ip route`), then `ping` the gateway.\n3. **Layer 4/7**: Test DNS resolution with `nslookup` or `dig @8.8.8.8 skysoftacademy.ac.ke`.\n\nDocument every baseline latency figure so anomalies stand out immediately.', 24, 2, FALSE),

-- Course 2 / Module 2
(8, 5, 'Hardening Ubuntu Linux Servers & UFW Firewalls', 'video', 'https://www.youtube.com/embed/WMy3OzvGHUM',
E'## Production Linux Hardening Baseline\n\nEvery public-facing server receives automated brute-force probes within minutes of going online.\n\n### Mandatory Hardening Steps\n- Disable root SSH login (`PermitRootLogin no`) and password auth (`PasswordAuthentication no`).\n- Enable UFW default-deny inbound policy: allow only `22/tcp` (or custom/VPN), `80/tcp`, and `443/tcp`.\n- Install `fail2ban` and configure unattended security updates.\n- Review `/var/log/auth.log` regularly for unauthorized access attempts.', 32, 1, FALSE),

(9, 5, 'TLS Certificates, Reverse Proxies & Least Privilege', 'reading', NULL,
E'## Encrypting Data in Transit\n\nUse Let\'s Encrypt with Certbot to issue free, auto-renewing TLS 1.3 certificates for every web service and API webhook (required by Safaricom Daraja callbacks).\n\nApply the **Principle of Least Privilege**: run web apps under dedicated non-root system accounts (`www-data`) with read-only permissions on application source code.', 20, 2, FALSE),

-- Course 2 / Module 3
(10, 6, 'Wireshark Packet Inspection & OWASP Top 10 Mitigation', 'project', NULL,
E'## Analyzing Captures & Defending Web Apps\n\nUse display filters in Wireshark such as `tcp.flags.syn == 1 && tcp.flags.ack == 0` to spot port scans, or `http.request.method == "POST"` to audit unencrypted credentials.\n\n### OWASP Top 10 Essentials\n- **Broken Access Control**: Verify object ownership on every API endpoint.\n- **Injection**: Parameterize all SQL queries and validate input schemas.\n- **Security Misconfiguration**: Disable stack traces (`APP_DEBUG=false`) in production.', 35, 1, FALSE),

-- Course 3 / Module 1
(11, 7, 'Python 3 Fundamentals & API Automation Scripts', 'video', 'https://www.youtube.com/embed/_uQrJ0TkZlc',
E'## Writing Production Python Automation\n\nUse `venv` or `uv` to isolate dependencies, `requests` or `httpx` for API integration, and `pathlib` for cross-platform file operations.\n\n```python\nimport requests\n\nresp = requests.get("https://api.example.co.ke/rates", timeout=10)\nresp.raise_for_status()\ndata = resp.json()\nprint(f"Fetched {len(data)} records")\n```\nAlways pass explicit timeouts and log failures cleanly.', 30, 1, TRUE),

(12, 7, 'Automating Excel, CSV & Email Reports in Python', 'reading', NULL,
E'## Business Process Automation\n\nKenyan SMEs and SACCOs spend hours manually reconciling spreadsheets. With `pandas` and `openpyxl`, you can ingest daily M-Pesa statement CSVs, match customer accounts, flag discrepancies, and export formatted Excel summary reports in seconds.', 25, 2, FALSE),

-- Course 3 / Module 2
(13, 8, 'Data Cleaning & Exploratory Analysis with Pandas', 'video', 'https://www.youtube.com/embed/vmEHCJofslg',
E'## Pandas Data Engineering Workflow\n\nReal datasets contain missing values, inconsistent date formats, and duplicate rows.\n\n### Core Pipeline\n1. Inspect schema via `df.info()` and `df.isna().sum()`.\n2. Normalize timestamps with `pd.to_datetime(..., errors="coerce")`.\n3. Deduplicate transaction IDs using `df.drop_duplicates(subset=["receipt_no"])`.\n4. Compute KPIs with `df.groupby("track")["fee_kes"].agg(["count", "sum", "mean"])`.', 34, 1, FALSE),

(14, 8, 'Building Predictive Models with Scikit-Learn', 'reading', NULL,
E'## Supervised Learning Without Data Leakage\n\nAlways split training and testing datasets (`train_test_split`) **before** fitting scalers or imputers. Use `Pipeline` and `ColumnTransformer` so preprocessing steps are reproducibly applied during both cross-validation and production inference.', 28, 2, FALSE),

-- Course 3 / Module 3
(15, 9, 'AI Workflow Automation & Structured LLM Outputs', 'project', NULL,
E'## Engineering Reliable AI Automations\n\nCombine deterministic Python validation (Pydantic schemas) with LLM reasoning to classify support tickets, summarize invoices, and extract structured fields from PDFs.\n\nAlways include human-in-the-loop review thresholds for financial or compliance decisions.', 38, 1, FALSE),

-- Course 4 / Module 1
(16, 10, 'Daraja OAuth 2.0 & 3,500-Second Token Caching', 'video', 'https://www.youtube.com/embed/WXsD0ZgxjRw',
E'## Safaricom Daraja Authentication Architecture\n\nEvery Daraja API call requires an `Authorization: Bearer <access_token>` header obtained from `/oauth/v1/generate?grant_type=client_credentials` using HTTP Basic Auth (`base64(ConsumerKey:ConsumerSecret)`).\n\n### Why 3,500-Second Caching Matters\nDaraja tokens expire in **3,599 seconds**. Requesting a fresh token on every checkout slows down STK Push latency and triggers rate limits. Cache the token in PostgreSQL (`mpesa_tokens`) or Redis with a **3,500-second TTL** (a 99-second safety buffer before expiry).', 32, 1, TRUE),

(17, 10, 'Phone Normalization & Lipa Na M-Pesa STK Push Request', 'reading', NULL,
E'## Server-Side MSISDN Normalization & STK Push\n\nUsers enter Kenyan phone numbers in many formats (`0712345678`, `0112345678`, `+254712345678`, `712345678`). Always normalize strictly on the server to 12 digits matching `^254(7|1)[0-9]{8}$`.\n\n### Password Generation\n```php\n$timestamp = date("YmdHis");\n$password  = base64_encode($shortCode . $passkey . $timestamp);\n```\nSend a POST request to `/mpesa/stkpush/v1/processrequest` with `TransactionType: "CustomerPayBillOnline"`, persist the returned `CheckoutRequestID` immediately with `status = "pending"`, and return it to the frontend for polling.', 30, 2, FALSE),

-- Course 4 / Module 2
(18, 11, 'Building Idempotent Daraja Callback Webhooks', 'video', NULL,
E'## Bulletproof Callback Webhook Handling\n\nSafaricom posts asynchronous payment outcomes to your HTTPS `CallBackURL`. Network retries can deliver the same webhook twice.\n\n### Production Idempotency Rules\n1. Enforce a **UNIQUE index** on `mpesa_receipt_number` in PostgreSQL.\n2. Wrap transaction update and enrollment activation inside a database transaction (`BEGIN ... COMMIT`).\n3. Check if `status === "completed"` already before re-applying business logic.\n4. Always respond with HTTP 200 and `{"ResultCode": 0, "ResultDesc": "Accepted"}` so Safaricom marks delivery successful.', 35, 1, FALSE),

(19, 11, 'STK Push Query Polling & Manual Paybill Fallback', 'project', NULL,
E'## Handling Timeouts Gracefully\n\nSometimes the customer\'s SIM toolkit prompt expires or the callback is delayed. Implement:\n1. **5-Second Frontend Polling**: Poll your backend status endpoint, which checks PostgreSQL first and falls back to Daraja `/mpesa/stkpushquery/v1/query`.\n2. **Manual Paybill Fallback**: After 45–60 seconds without confirmation, display Paybill instructions (`Paybill: 522533`, `Account: SKYSOFT-<ID>`) and allow the student to submit their M-Pesa receipt code for reconciliation.', 30, 2, FALSE),

-- Course 5 / Module 1
(20, 12, 'Containerizing React, PHP & PostgreSQL with Docker', 'video', 'https://www.youtube.com/embed/3c-iBn73dDE',
E'## Multi-Stage Dockerfiles & Compose\n\nUse multi-stage builds for React (build with `node:20-alpine`, serve static assets via `nginx:alpine`) so final images stay under 40 MB.\n\nAlways mount named volumes for PostgreSQL (`pgdata:/var/lib/postgresql/data`) so database state survives container rebuilds.', 34, 1, TRUE),

(21, 12, 'Nginx Reverse Proxy, SSL & Performance Tuning', 'reading', NULL,
E'## Routing Frontend & API Under One Domain\n\nConfigure Nginx to serve the React SPA at `/` with `try_files $uri /index.html;`, and proxy `/api/` requests cleanly to your PHP-FPM upstream while passing `X-Forwarded-For` and `X-Forwarded-Proto` headers.', 26, 2, FALSE),

-- Course 5 / Module 2
(22, 13, 'CI/CD Automation with GitHub Actions & Backups', 'project', NULL,
E'## Zero-Downtime Pipelines & Automated PostgreSQL Backups\n\nAutomate linting (`php -l`, `npm run build`) on every pull request. Schedule nightly `pg_dump` backups encrypted and uploaded to off-site object storage, and test restoration monthly.', 36, 1, FALSE),

-- Course 6 / Module 1
(23, 14, 'PC Hardware Diagnostics, ESD Safety & UEFI Recovery', 'video', 'https://www.youtube.com/embed/ExxFxD4OSZ0',
E'## Systematic Hardware Troubleshooting\n\nAlways ground yourself against Electrostatic Discharge (ESD) before touching RAM or motherboards.\n\n### POST Diagnostic Flow\n1. Verify PSU rail voltages and power LEDs.\n2. Reseat RAM DIMMs and test one stick at a time.\n3. Check NVMe/SSD SMART health status and BIOS/UEFI boot order.', 28, 1, TRUE),

(24, 14, 'Windows 11 & Ubuntu Linux Workstation Deployment', 'reading', NULL,
E'## Clean Enterprise Workstation Setup\n\nStandardize GPT partitioning, BitLocker/LUKS full-disk encryption, standard non-admin user accounts, and verified hardware drivers before handing a machine to staff.', 24, 2, FALSE),

-- Course 6 / Module 2
(25, 15, 'Office LAN Printers, 3-2-1 Backups & Helpdesk SLAs', 'project', NULL,
E'## Delivering Reliable IT Support\n\nAssign static DHCP reservations to office network printers so IP changes never break printing.\n\nFollow the **3-2-1 Backup Rule**: 3 copies of data, on 2 different media types, with 1 copy stored off-site (cloud or remote vault).', 30, 1, FALSE);

-- =============================================================================
-- DOWNLOADABLE PROJECT & STUDY RESOURCES
-- =============================================================================
INSERT INTO lesson_resources (lesson_id, title, file_url, file_type, file_size_label) VALUES
(1, 'SkySoft React + Tailwind Component Starter Kit.zip', '/downloads/ssa-react-tailwind-starter.zip', 'ZIP', '2.4 MB'),
(3, 'PHP 8 PDO REST Boilerplate & Postman Collection.zip', '/downloads/ssa-php8-pdo-boilerplate.zip', 'ZIP', '1.8 MB'),
(5, 'Full-Stack Capstone Grading Rubric.pdf', '/downloads/ssa-fswd-capstone-rubric.pdf', 'PDF', '640 KB'),
(6, 'Enterprise CIDR Subnetting Cheat Sheet.pdf', '/downloads/ssa-cidr-cheatsheet.pdf', 'PDF', '890 KB'),
(8, 'Ubuntu 24.04 Production Hardening Checklist.pdf', '/downloads/ssa-linux-hardening.pdf', 'PDF', '1.1 MB'),
(10, 'Sample PCAP Intrusion Lab Dataset.pcapng', '/downloads/ssa-wireshark-lab.pcapng', 'PCAP', '4.6 MB'),
(11, 'Python Automation Starter Notebooks.zip', '/downloads/ssa-python-automation.zip', 'ZIP', '3.1 MB'),
(13, 'Kenya Retail Sales Sample Dataset.csv', '/downloads/ssa-kenya-retail-sales.csv', 'CSV', '1.5 MB'),
(16, 'Safaricom Daraja STK Push Architecture Diagram.pdf', '/downloads/ssa-daraja-architecture.pdf', 'PDF', '950 KB'),
(18, 'Idempotent M-Pesa Callback Sample Payloads.json', '/downloads/ssa-daraja-callbacks.json', 'JSON', '48 KB'),
(20, 'Docker Compose Stack (React + PHP + Postgres).zip', '/downloads/ssa-docker-stack.zip', 'ZIP', '1.2 MB'),
(23, 'IT Support Hardware Diagnostic Flowchart.pdf', '/downloads/ssa-it-diagnostics.pdf', 'PDF', '780 KB');

-- =============================================================================
-- MODULE QUIZ QUESTIONS (3 Questions per Module = 45 Questions)
-- =============================================================================
INSERT INTO quiz_questions (module_id, question_text, options, correct_option_index, explanation, sort_order) VALUES
-- Module 1
(1, 'Why should React route guards always be paired with backend authorization checks?',
 '["Route guards only work on desktop browsers", "Client-side code can be inspected or bypassed, so the server must enforce RBAC", "React Router does not support redirects", "Backend checks replace the need for login screens"]'::jsonb,
 1, 'Frontend guards improve UX, but true security requires server-side JWT verification and role checks on every protected API endpoint.', 1),
(1, 'Which Tailwind utility approach follows mobile-first responsive design?',
 '["Define desktop styles first then override with sm:", "Define base mobile layout first, then add md: and lg: breakpoints", "Use inline style attributes for all widths", "Disable viewport meta tags"]'::jsonb,
 1, 'Tailwind CSS is mobile-first: unprefixed utilities apply to all screens, while md: and lg: apply at larger breakpoints.', 2),
(1, 'What is the primary benefit of separating design tokens in Tailwind config?',
 '["Faster PostgreSQL queries", "Consistent institutional colors and typography across every component", "Automatic M-Pesa settlement", "Eliminates the need for semantic HTML"]'::jsonb,
 1, 'Centralized tokens guarantee visual consistency across buttons, headers, badges, and forms.', 3),

-- Module 2
(2, 'Which PDO practice prevents SQL injection attacks in PHP 8 APIs?',
 '["Concatenating $_GET directly into SQL strings", "Using parameterized prepared statements with bound values", "Encoding SQL queries in Base64", "Disabling PostgreSQL indexes"]'::jsonb,
 1, 'Prepared statements separate SQL structure from user-supplied data, preventing SQL injection.', 1),
(2, 'Why should JWT signatures be verified using hash_equals() in PHP?',
 '["It compresses the JSON payload", "It prevents timing side-channel attacks during signature comparison", "It automatically refreshes expired tokens", "It hashes passwords with bcrypt"]'::jsonb,
 1, 'Constant-time comparison via hash_equals() mitigates timing attacks.', 2),
(2, 'Which PostgreSQL index guarantees a receipt number cannot be inserted twice while still allowing NULL for pending rows?',
 '["A standard non-unique B-tree index", "A partial UNIQUE index with WHERE mpesa_receipt_number IS NOT NULL", "A GIN full-text index", "A foreign key constraint"]'::jsonb,
 1, 'Partial unique indexes enforce uniqueness for non-null values without blocking multiple pending NULL records.', 3),

-- Module 3
(3, 'What HTTP status code should a PHP API return when a Bearer JWT is missing or expired?',
 '["200 OK", "401 Unauthorized", "301 Moved Permanently", "502 Bad Gateway"]'::jsonb,
 1, '401 Unauthorized signals the client to clear invalid credentials and prompt re-authentication.', 1),
(3, 'Where should database passwords and JWT secrets be stored in production?',
 '["Committed directly in frontend React components", "In server-side environment variables (.env excluded from Git)", "In public CSS comments", "In browser localStorage"]'::jsonb,
 1, 'Secrets belong exclusively in server-side environment configuration outside version control.', 2),
(3, 'What does running npm run build produce for a Vite React application?',
 '["A PostgreSQL backup dump", "Optimized static HTML, CSS, and JS bundles ready for production hosting", "A PHP Composer lock file", "An SSL certificate"]'::jsonb,
 1, 'Vite bundles and minifies the React app into static assets served from dist/.', 3),

-- Module 4
(4, 'How many usable host IP addresses are available in a /26 IPv4 subnet?',
 '["254", "126", "62", "30"]'::jsonb,
 2, 'A /26 subnet has 64 total addresses minus network and broadcast addresses = 62 usable hosts.', 1),
(4, 'What is the primary security benefit of VLAN segmentation on an office switch?',
 '["Increases Wi-Fi antenna range", "Isolates broadcast domains and limits lateral movement between departments", "Eliminates the need for firewalls", "Replaces DNS servers"]'::jsonb,
 1, 'VLANs separate traffic logically so compromised guest or IoT devices cannot directly reach servers.', 2),
(4, 'Which command-line tool verifies whether a domain name resolves to an IP address?',
 '["nslookup or dig", "chmod", "tar", "fdisk"]'::jsonb,
 0, 'nslookup and dig query DNS resolvers to test name resolution.', 3),

-- Module 5
(5, 'Which SSH daemon setting best protects a public Linux server from password brute-force attacks?',
 '["PermitRootLogin yes", "PasswordAuthentication no with SSH key-based authentication", "Opening port 23 for Telnet", "Disabling system logs"]'::jsonb,
 1, 'Disabling password authentication and enforcing SSH keys eliminates password brute-forcing.', 1),
(5, 'What is the safest default inbound policy for a production UFW firewall?',
 '["Allow all inbound ports", "Deny all inbound traffic by default and explicitly allow only required ports", "Block all outbound DNS", "Disable loopback traffic"]'::jsonb,
 1, 'Default-deny inbound ensures only explicitly authorized services (such as HTTPS 443) are reachable.', 2),
(5, 'Why does Safaricom Daraja require HTTPS on your callback URL?',
 '["HTTP does not support JSON", "TLS encrypts payment payloads in transit and authenticates the endpoint", "HTTPS bypasses firewalls", "PostgreSQL requires HTTPS"]'::jsonb,
 1, 'TLS protects sensitive transaction callbacks from eavesdropping and tampering.', 3),

-- Module 6
(6, 'In Wireshark, what does a sudden flood of TCP SYN packets to many sequential ports typically indicate?',
 '["Normal DNS caching", "A TCP port scan / reconnaissance attempt", "A successful TLS handshake", "DHCP lease renewal"]'::jsonb,
 1, 'Rapid SYN probes across many ports are a classic signature of port scanning.', 1),
(6, 'Which setting should ALWAYS be disabled in production PHP applications to prevent leaking stack traces?',
 '["PDO exceptions", "APP_DEBUG / display_errors", "HTTPS redirects", "Prepared statements"]'::jsonb,
 1, 'Exposing debug stack traces reveals file paths, database structure, and environment details.', 2),
(6, 'What does verifying resource ownership on every API endpoint defend against?',
 '["Broken Object Level Authorization (OWASP Broken Access Control)", "Hardware overheating", "DNS cache poisoning", "Packet fragmentation"]'::jsonb,
 0, 'Checking that the authenticated user owns or is authorized for the requested record prevents BOLA/IDOR.', 3),

-- Module 7
(7, 'Why should every requests.get() call in Python automation include a timeout parameter?',
 '["To speed up CPU clock frequency", "To prevent scripts from hanging indefinitely when a remote server stalls", "To bypass SSL verification", "To compress JSON payloads"]'::jsonb,
 1, 'Without a timeout, a stalled TCP connection can freeze scheduled automation jobs forever.', 1),
(7, 'What is the purpose of a Python virtual environment (venv)?',
 '["Running Windows inside Linux", "Isolating project package dependencies to prevent version conflicts", "Compiling Python into C++", "Hosting PostgreSQL databases"]'::jsonb,
 1, 'Virtual environments keep each project’s packages isolated and reproducible.', 2),
(7, 'Which library is standard for tabular data reconciliation and CSV/Excel transformation in Python?',
 '["Pandas", "PyGame", "Tkinter", "Turtle"]'::jsonb,
 0, 'Pandas provides DataFrames optimized for cleaning, grouping, and exporting structured business data.', 3),

-- Module 8
(8, 'Why must train_test_split be performed BEFORE fitting scalers or imputers?',
 '["To reduce RAM usage only", "To prevent data leakage from the test set into training statistics", "Scikit-Learn crashes otherwise", "To delete duplicate columns"]'::jsonb,
 1, 'Fitting preprocessors on the full dataset leaks test distribution info and inflates validation scores.', 1),
(8, 'Which Pandas method removes duplicate transactions based on a specific receipt column?',
 '["df.drop_duplicates(subset=[\"receipt_no\"])", "df.sort_values()", "df.fillna(0)", "df.describe()"]'::jsonb,
 0, 'drop_duplicates(subset=...) retains unique records keyed by the specified column.', 2),
(8, 'Which Scikit-Learn construct bundles preprocessing and model estimation cleanly?',
 '["Pipeline", "DataFrame", "ThreadPool", "Iterator"]'::jsonb,
 0, 'Scikit-Learn Pipelines apply identical transformations during training, cross-validation, and inference.', 3),

-- Module 9
(9, 'Why pair LLM API outputs with strict JSON schema validation (e.g., Pydantic)?',
 '["To make prompts longer", "To guarantee predictable, strongly-typed data for downstream software systems", "To replace databases", "To disable API authentication"]'::jsonb,
 1, 'Schema validation ensures automated pipelines reject malformed or missing fields safely.', 1),
(9, 'What is a best practice when deploying AI automation for financial approvals?',
 '["Auto-approve every transaction without logs", "Include confidence thresholds, audit logging, and human-in-the-loop review", "Remove input validation", "Hardcode API keys in client JS"]'::jsonb,
 1, 'Audit trails and human review safeguard financial integrity.', 2),
(9, 'What does RAG stand for in practical AI document pipelines?',
 '["Random Access Graphics", "Retrieval-Augmented Generation", "Relational API Gateway", "Rapid Array Grouping"]'::jsonb,
 1, 'RAG retrieves relevant grounded context from trusted documents before generating an answer.', 3),

-- Module 10
(10, 'What is the recommended server-side cache TTL for a Safaricom Daraja OAuth Bearer token?',
 '["60 seconds", "3,500 seconds (safety buffer below the 3,599-second expiry)", "24 hours", "Never cache tokens"]'::jsonb,
 1, 'Daraja tokens expire at 3,599s; caching for 3,500s maximizes performance while avoiding expired-token errors.', 1),
(10, 'How should the phone number 0712345678 be normalized before sending to Daraja STK Push?',
 '["+254712345678", "254712345678", "00254712345678", "712345678"]'::jsonb,
 1, 'Daraja expects 12-digit international format without a leading plus sign: 2547XXXXXXXX or 2541XXXXXXXX.', 2),
(10, 'How is the Daraja Lipa Na M-Pesa STK Push Password field constructed?',
 '["MD5(ConsumerKey)", "Base64(BusinessShortCode + Passkey + Timestamp)", "SHA256(PhoneNumber)", "Plaintext Passkey"]'::jsonb,
 1, 'The STK Push password is the Base64 encoding of ShortCode concatenated with Passkey and YYYYMMDDHHMMSS Timestamp.', 3),

-- Module 11
(11, 'What exact JSON response should your M-Pesa callback endpoint return to Safaricom upon receipt?',
 '["{\"status\": \"ok\"}", "{\"ResultCode\": 0, \"ResultDesc\": \"Accepted\"}", "Plain text OK", "{\"Error\": false}"]'::jsonb,
 1, 'Safaricom expects ResultCode 0 and ResultDesc Accepted to acknowledge callback delivery.', 1),
(11, 'How do you guarantee duplicate Daraja callbacks never create duplicate enrollments or revenue entries?',
 '["Ignore all callbacks", "Enforce a unique constraint on mpesa_receipt_number and process idempotently inside a DB transaction", "Delete previous transactions daily", "Trust frontend browser state"]'::jsonb,
 1, 'Database uniqueness on mpesa_receipt_number plus transactional idempotency prevents duplicate processing.', 2),
(11, 'What should the frontend do if a user does not receive or complete the STK Push within 45–60 seconds?',
 '["Crash the page", "Poll /stkpushquery every 5 seconds and present a Manual Paybill fallback option", "Charge the user twice automatically", "Log the user out"]'::jsonb,
 1, 'Polling with a clear manual Paybill fallback ensures students can always complete enrollment smoothly.', 3),

-- Module 12
(12, 'Why are multi-stage Docker builds recommended for React applications?',
 '["They disable HTTPS", "They exclude Node build tools from the final runtime image, reducing size and attack surface", "They run PostgreSQL inside the browser", "They prevent Git commits"]'::jsonb,
 1, 'Multi-stage builds copy only the compiled static dist/ artifacts into a minimal Nginx container.', 1),
(12, 'How do you ensure PostgreSQL data persists when a Docker container is recreated?',
 '["Store data in /tmp", "Mount a persistent Docker named volume to /var/lib/postgresql/data", "Rebuild the image every hour", "Disable Docker Compose"]'::jsonb,
 1, 'Named volumes persist database files independently of container lifecycles.', 2),
(12, 'What directive allows an Nginx server to handle client-side React Router URLs like /courses/cloud-computing?',
 '["try_files $uri $uri/ /index.html;", "deny all;", "autoindex on;", "proxy_cache off;"]'::jsonb,
 0, 'Falling back to /index.html lets React Router resolve nested SPA routes cleanly.', 3),

-- Module 13
(13, 'What is the primary goal of running automated build and lint checks in CI/CD on every pull request?',
 '["Slowing down developers", "Catching syntax, build, and regression defects before code reaches production", "Replacing version control", "Deleting staging servers"]'::jsonb,
 1, 'Automated CI gates catch broken code early and maintain production reliability.', 1),
(13, 'Why must database backup restoration be tested periodically?',
 '["Backups compress automatically only when restored", "An untested backup might be corrupted or missing schema dependencies during a real outage", "PostgreSQL requires weekly restores", "It clears browser cache"]'::jsonb,
 1, 'Only a verified restore drill confirms your backups will work in an emergency.', 2),
(13, 'Which tool dumps a consistent logical backup of a running PostgreSQL database?',
 '["pg_dump", "npm install", "ping", "composer dump"]'::jsonb,
 0, 'pg_dump creates consistent snapshots of PostgreSQL databases without blocking normal reads.', 3),

-- Module 14
(14, 'Why must technicians follow ESD (Electrostatic Discharge) precautions when servicing PC internals?',
 '["To clean dust faster", "Static electricity invisible to humans can permanently damage sensitive RAM and motherboard ICs", "To speed up BIOS boot", "To activate Windows licenses"]'::jsonb,
 1, 'Even minor static discharges can destroy CMOS and memory components.', 1),
(14, 'If a desktop powers on with spinning fans but produces no display and beep codes, what is a primary first hardware check?',
 '["Reinstall Microsoft Word", "Reseat RAM modules and verify power cables / GPU seating", "Replace the mouse", "Change the office Wi-Fi password"]'::jsonb,
 1, 'Unseated RAM or power connectors are the most frequent causes of POST failures.', 2),
(14, 'Which feature encrypts an entire Windows workstation drive to protect data if a laptop is stolen?',
 '["BitLocker", "Notepad", "Task Manager", "Paint"]'::jsonb,
 0, 'BitLocker provides full-volume encryption on Windows (with LUKS as the Linux equivalent).', 3),

-- Module 15
(15, 'What does the 3-2-1 backup strategy specify?',
 '["3 passwords, 2 monitors, 1 keyboard", "3 copies of data, on 2 different media types, with 1 copy stored off-site", "3 servers in 2 rooms with 1 UPS", "3 backups per year"]'::jsonb,
 1, '3-2-1 protects against hardware failure, ransomware, and physical site disasters.', 1),
(15, 'Why should shared office network printers be configured with a static IP or DHCP reservation?',
 '["So they print in color", "So their IP address never changes after router reboots, preventing broken print queues", "To disable Wi-Fi", "To reduce toner usage"]'::jsonb,
 1, 'DHCP reservations keep printer addresses stable so staff computers never lose connectivity.', 2),
(15, 'In ITIL helpdesk management, what defines the agreed maximum response and resolution time for support tickets?',
 '["SLA (Service Level Agreement)", "BIOS", "HTML", "MAC Address"]'::jsonb,
 0, 'Service Level Agreements establish clear response and resolution commitments.', 3);

-- =============================================================================
-- SAMPLE ENROLLMENTS, PROGRESS, QUIZ ATTEMPTS, M-PESA LEDGER & CERTIFICATE
-- =============================================================================
INSERT INTO enrollments (id, user_id, course_id, study_mode, status, access_source, progress_percent, enrolled_at, completed_at) VALUES
(1, 4, 1, 'Evening (Online)', 'completed', 'mpesa', 100, NOW() - INTERVAL '42 days', NOW() - INTERVAL '3 days'),
(2, 4, 4, 'Weekend (Online)', 'active', 'mpesa', 50, NOW() - INTERVAL '10 days', NULL),
(3, 5, 3, 'Evening (Online)', 'active', 'mpesa', 60, NOW() - INTERVAL '18 days', NULL),
(4, 6, 2, 'Day (Physical)', 'active', 'manual_paybill', 20, NOW() - INTERVAL '5 days', NULL);

-- Brian Mwangi completed all 5 lessons of Course 1 (Full-Stack Web Development)
INSERT INTO lesson_progress (user_id, lesson_id, is_completed, completed_at) VALUES
(4, 1, TRUE, NOW() - INTERVAL '35 days'),
(4, 2, TRUE, NOW() - INTERVAL '30 days'),
(4, 3, TRUE, NOW() - INTERVAL '20 days'),
(4, 4, TRUE, NOW() - INTERVAL '12 days'),
(4, 5, TRUE, NOW() - INTERVAL '4 days'),
-- Brian Mwangi started Course 4 (M-Pesa Daraja): 2 of 4 lessons completed
(4, 16, TRUE, NOW() - INTERVAL '8 days'),
(4, 17, TRUE, NOW() - INTERVAL '6 days'),
-- Amina Hassan started Course 3: 3 of 5 lessons
(5, 11, TRUE, NOW() - INTERVAL '14 days'),
(5, 12, TRUE, NOW() - INTERVAL '10 days'),
(5, 13, TRUE, NOW() - INTERVAL '6 days'),
-- Kevin Kiprop started Course 2: 1 of 5 lessons
(6, 6, TRUE, NOW() - INTERVAL '3 days');

-- Brian Mwangi passed all 3 modules of Course 1
INSERT INTO quiz_attempts (user_id, module_id, score_percent, correct_count, total_questions, passed, answers, attempted_at) VALUES
(4, 1, 100, 3, 3, TRUE, '{"1":1,"2":1,"3":1}'::jsonb, NOW() - INTERVAL '28 days'),
(4, 2, 100, 3, 3, TRUE, '{"4":1,"5":1,"6":1}'::jsonb, NOW() - INTERVAL '11 days'),
(4, 3, 100, 3, 3, TRUE, '{"7":1,"8":1,"9":1}'::jsonb, NOW() - INTERVAL '3 days'),
(4, 10, 100, 3, 3, TRUE, '{"28":1,"29":1,"30":1}'::jsonb, NOW() - INTERVAL '5 days'),
(5, 7, 100, 3, 3, TRUE, '{"19":1,"20":1,"21":0}'::jsonb, NOW() - INTERVAL '9 days');

-- Sample M-Pesa Transactions Ledger
INSERT INTO mpesa_transactions (
    id, user_id, course_id, enrollment_id, phone_number, amount_kes, study_mode,
    payment_method, merchant_request_id, checkout_request_id, mpesa_receipt_number,
    account_reference, result_code, result_desc, transaction_date, status, created_at
) VALUES
(1, 4, 1, 1, '254712345678', 18500, 'Evening (Online)', 'stk_push',
 '29115-34620561-1', 'ws_CO_1412202610150001', 'TLQ8K9P2M1', 'SKYSOFT-FSWD101',
 0, 'The service request is processed successfully.', '20261102101522', 'completed', NOW() - INTERVAL '42 days'),
(2, 4, 4, 2, '254712345678', 12500, 'Weekend (Online)', 'stk_push',
 '29115-34620561-2', 'ws_CO_1412202611300002', 'TLR4N7X8Q3', 'SKYSOFT-MPESA104',
 0, 'The service request is processed successfully.', '20261204113044', 'completed', NOW() - INTERVAL '10 days'),
(3, 5, 3, 3, '254798765432', 20000, 'Evening (Online)', 'stk_push',
 '29115-34620561-3', 'ws_CO_1412202614200003', 'TLS2M5V9R7', 'SKYSOFT-PYAI103',
 0, 'The service request is processed successfully.', '20261126142110', 'completed', NOW() - INTERVAL '18 days'),
(4, 6, 2, 4, '254112233445', 16000, 'Day (Physical)', 'manual_paybill',
 NULL, 'MANUAL_PB_141220260004', 'TLT9H3W4K8', 'SKYSOFT-NETSEC102',
 0, 'Manual Paybill verified and confirmed by Registrar.', '20261209091500', 'completed', NOW() - INTERVAL '5 days'),
(5, 5, 5, NULL, '254798765432', 19000, 'Weekend (Hybrid)', 'stk_push',
 '29115-34620561-5', 'ws_CO_1412202616450005', NULL, 'SKYSOFT-CLOUD105',
 1032, 'Request cancelled by user.', NULL, 'cancelled', NOW() - INTERVAL '2 days'),
(6, 6, 6, NULL, '254112233445', 10500, 'Day (Physical)', 'manual_paybill',
 NULL, 'MANUAL_PB_141220260006', 'TLU1P8C6D2', 'SKYSOFT-ITSUP106',
 NULL, 'Awaiting finance verification of manual Paybill code.', NULL, 'pending_verification', NOW() - INTERVAL '4 hours');

-- Sample Verified Certificate of Competence (verify at /verify/SSA-2026-FSWD01)
INSERT INTO certificates (id, user_id, course_id, certificate_code, verification_hash, issued_at, metadata) VALUES
(1, 4, 1, 'SSA-2026-FSWD01',
 '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
 NOW() - INTERVAL '3 days',
 '{"student_name": "Brian Mwangi", "course_title": "Full-Stack Web Development (React & PHP)", "course_code": "SSA-FSWD-101", "duration": "8 Weeks", "average_quiz_score": 100, "issuer": "SkySoft Academy — School of Technology & Innovation", "powered_by": "SkySoft Systems"}'::jsonb);

-- Reset PostgreSQL serial sequences to max seeded IDs
SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 1) FROM users));
SELECT setval('courses_id_seq', (SELECT COALESCE(MAX(id), 1) FROM courses));
SELECT setval('modules_id_seq', (SELECT COALESCE(MAX(id), 1) FROM modules));
SELECT setval('lessons_id_seq', (SELECT COALESCE(MAX(id), 1) FROM lessons));
SELECT setval('lesson_resources_id_seq', (SELECT COALESCE(MAX(id), 1) FROM lesson_resources));
SELECT setval('quiz_questions_id_seq', (SELECT COALESCE(MAX(id), 1) FROM quiz_questions));
SELECT setval('enrollments_id_seq', (SELECT COALESCE(MAX(id), 1) FROM enrollments));
SELECT setval('lesson_progress_id_seq', (SELECT COALESCE(MAX(id), 1) FROM lesson_progress));
SELECT setval('quiz_attempts_id_seq', (SELECT COALESCE(MAX(id), 1) FROM quiz_attempts));
SELECT setval('mpesa_transactions_id_seq', (SELECT COALESCE(MAX(id), 1) FROM mpesa_transactions));
SELECT setval('certificates_id_seq', (SELECT COALESCE(MAX(id), 1) FROM certificates));

-- =============================================================================
-- 13. EXTENDED LMS TABLES (Resets, Submissions, Q&A, Reviews, Inquiries, Audits, Rate Limits, Settings)
-- =============================================================================
CREATE TABLE IF NOT EXISTS password_resets (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS lesson_comments (
    id          BIGSERIAL PRIMARY KEY,
    lesson_id   BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id   BIGINT REFERENCES lesson_comments(id) ON DELETE CASCADE,
    body        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS course_reviews (
    id          BIGSERIAL PRIMARY KEY,
    course_id   BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_review_user UNIQUE (course_id, user_id)
);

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

CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key  VARCHAR(180) PRIMARY KEY,
    hits        INTEGER NOT NULL DEFAULT 1,
    reset_at    TIMESTAMPTZ NOT NULL
);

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

COMMIT;
