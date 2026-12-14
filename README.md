# SkySoft Academy — School of Technology & Innovation

**Powered by SkySoft Systems**

A complete, production-ready Learning Management System (LMS) and paid short-course e-college platform built with **React (Vite) + Tailwind CSS**, **PHP 8+ RESTful API (PDO + JWT RBAC)**, **PostgreSQL**, and **Safaricom Daraja M-Pesa STK Push**.

---

## Architecture & Directory Layout

```text
SkySoft Academy/
├── .env.example                 # Root environment template (PostgreSQL, JWT, Safaricom Daraja)
├── database/
│   └── schema.sql               # Normalized PostgreSQL DDL, indexes, triggers & 6-course seed data
├── backend/                     # PHP 8+ RESTful API (MVC / Service Architecture)
│   ├── composer.json            # PSR-4 autoload config (zero-dependency fallback included)
│   ├── .env.example
│   ├── public/
│   │   ├── index.php            # Front controller, CORS, JSON exception handler & route table
│   │   └── .htaccess
│   └── src/
│       ├── Config/              # Env.php, Database.php (PDO pgsql singleton)
│       ├── Core/                # Request.php, Response.php, Router.php, AuthMiddleware.php
│       ├── Services/            # JwtService.php, MpesaService.php, CertificateService.php
│       └── Controllers/         # Auth, Course, Payment, Student, Certificate, Admin
└── frontend/                    # React 18 + Vite + Tailwind CSS + Lucide Icons
    ├── package.json
    ├── tailwind.config.js       # Exact SkySoft Academy institutional light-mode palette
    ├── vite.config.js
    └── src/
        ├── components/          # Navbar, Footer, CourseCard, MpesaCheckoutModal, ProtectedRoute
        ├── context/             # AuthContext (JWT session & RBAC state)
        ├── pages/               # Home, Courses, CourseDetail, Dashboard, CoursePlayer, Verify, Admin, Auth
        └── services/            # api.js (REST client), pdfGenerator.js (Branded PDF + QR generator)
```

---

## Visual Identity (Strictly Light Mode)

- **Primary Royal Blue (`#0033CC` / `#0A369D`)**: Hero banner, active navigation, institutional headers, and progress bars.
- **Secondary Deep Navy (`#0B1F51`)**: High-contrast headings and primary body typography.
- **Crimson Red (`#D32F2F` / `#C62828`)**: Primary conversion CTAs (`Enroll Now`, `Apply Now`), duration badges, and institutional footer bar.
- **Vibrant Gold (`#FACC15` / `#EAB308`)**: `Enrollment Ongoing` pills, milestone markers, checkmarks, and curved hero accents.
- **Pure White (`#FFFFFF`) & Soft Off-White (`#F8FAFC`)**: Canvases, course cards, and distraction-free reading viewports.

---

## Quick Start

### 1. PostgreSQL Database Setup

```bash
createdb skysoft_academy
psql -U postgres -d skysoft_academy -f database/schema.sql
```

This creates all 12 normalized tables, foreign keys, unique partial indexes (`uq_mpesa_receipt_number`), and seeds all **6 SkySoft Academy short courses** with modules, lessons, downloadable resources, MCQ quizzes, sample M-Pesa transactions, and a verified graduate certificate (`SSA-2026-FSWD01`).

### 2. PHP 8+ REST API Backend

```bash
cd backend
cp .env.example .env
# Update DB_PASSWORD, JWT_SECRET, and Safaricom Daraja keys in backend/.env
php -S 127.0.0.1:8000 -t public
```

Verify health endpoint: `GET http://127.0.0.1:8000/api/health`

> **Tip for local testing without Daraja credentials:** Set `MPESA_SIMULATE_LOCAL=true` in `backend/.env` to simulate STK Push confirmation after 6 seconds while testing the full PostgreSQL enrollment and ledger flow.

### 3. React Frontend (Vite + Tailwind CSS)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Safaricom Daraja M-Pesa Integration Highlights

- **Phone Normalization**: Server-side strict normalization in `MpesaService::normalizePhoneNumber()` converts `07XXXXXXXX`, `01XXXXXXXX`, `+254...`, or `7XXXXXXXX` to `2547XXXXXXXX` / `2541XXXXXXXX`.
- **OAuth Token Cache (3,500s TTL)**: Stored in PostgreSQL table `mpesa_tokens` with a 3,500-second expiry buffer (below Daraja's 3,599-second expiry).
- **Idempotent Callback Webhook (`POST /api/payments/mpesa/callback`)**: Enforces a unique partial index on `mpesa_receipt_number`, activates enrollments atomically inside a PostgreSQL transaction, and always returns HTTP 200 `{"ResultCode": 0, "ResultDesc": "Accepted"}`.
- **5-Second Polling & Manual Paybill Fallback**: The checkout modal polls `GET /api/payments/mpesa/status/:checkoutRequestId` (which falls back to `/mpesa/stkpushquery/v1/query`) every 5 seconds and smoothly switches to a Manual Paybill (`522533`) submission flow if the STK prompt times out.

---

## Seeded Demo Accounts (Password: `Password123!`)

| Role | Email | Access Scope |
|---|---|---|
| **Admin** | `admin@skysoftacademy.ac.ke` | Full Curriculum Builder, M-Pesa Revenue Ledger, Learner Access Control |
| **Instructor** | `grace.wanjiku@skysoftacademy.ac.ke` | Course & Curriculum Builder, Learner Progress View |
| **Student** | `brian.mwangi@student.skysoftacademy.ac.ke` | Enrolled in Full-Stack (100%, Certified `SSA-2026-FSWD01`) & M-Pesa Daraja (50%) |

Sample Public Certificate Verification URL: `/verify/SSA-2026-FSWD01`
