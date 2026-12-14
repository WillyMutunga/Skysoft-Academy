<?php

declare(strict_types=1);

namespace SkySoft\Services;

use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Config\Env;

/**
 * Automated Certificate of Competence Eligibility, SHA-256 Verification, and Branded PDF Generator.
 */
final class CertificateService
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::connection();
    }

    /**
     * Evaluate whether a student has completed all lessons and passed all module quizzes in a course.
     *
     * @return array<string, mixed>
     */
    public function evaluateEligibility(int $userId, int $courseId): array
    {
        $lessonStmt = $this->pdo->prepare(
            'SELECT
                COUNT(l.id) AS total_lessons,
                COUNT(lp.id) FILTER (WHERE lp.is_completed = TRUE) AS completed_lessons
             FROM modules m
             JOIN lessons l ON l.module_id = m.id
             LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = :uid
             WHERE m.course_id = :cid'
        );
        $lessonStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $lessonRow = $lessonStmt->fetch(PDO::FETCH_ASSOC) ?: ['total_lessons' => 0, 'completed_lessons' => 0];

        $totalLessons = (int) $lessonRow['total_lessons'];
        $completedLessons = (int) $lessonRow['completed_lessons'];

        // Check every module that has at least 1 quiz question
        $quizStmt = $this->pdo->prepare(
            'SELECT
                m.id AS module_id,
                m.title AS module_title,
                m.pass_score_percent,
                COUNT(q.id) AS question_count,
                COALESCE(MAX(qa.score_percent), 0) AS best_score,
                BOOL_OR(qa.passed) AS has_passed
             FROM modules m
             LEFT JOIN quiz_questions q ON q.module_id = m.id
             LEFT JOIN quiz_attempts qa ON qa.module_id = m.id AND qa.user_id = :uid
             WHERE m.course_id = :cid
             GROUP BY m.id, m.title, m.pass_score_percent
             ORDER BY m.sort_order ASC'
        );
        $quizStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $modules = $quizStmt->fetchAll(PDO::FETCH_ASSOC);

        $quizzesRequired = 0;
        $quizzesPassed = 0;
        $scoreSum = 0;

        foreach ($modules as $mod) {
            if ((int) $mod['question_count'] > 0) {
                $quizzesRequired++;
                if ($mod['has_passed'] === true || $mod['has_passed'] === 't' || $mod['has_passed'] === 1) {
                    $quizzesPassed++;
                }
                $scoreSum += (int) $mod['best_score'];
            }
        }

        $allLessonsDone = $totalLessons > 0 && $completedLessons >= $totalLessons;
        $allQuizzesPassed = $quizzesPassed >= $quizzesRequired;
        $eligible = $allLessonsDone && $allQuizzesPassed;
        $averageScore = $quizzesRequired > 0 ? (int) round($scoreSum / $quizzesRequired) : 100;

        return [
            'eligible' => $eligible,
            'total_lessons' => $totalLessons,
            'completed_lessons' => $completedLessons,
            'quizzes_required' => $quizzesRequired,
            'quizzes_passed' => $quizzesPassed,
            'average_quiz_score' => $averageScore,
        ];
    }

    /**
     * Issue or retrieve an existing Certificate of Competence for an eligible student.
     *
     * @return array<string, mixed>
     */
    public function issueIfEligible(int $userId, int $courseId): array
    {
        $existingStmt = $this->pdo->prepare(
            'SELECT c.*, u.full_name AS student_name, cr.title AS course_title, cr.code AS course_code, cr.duration_label
             FROM certificates c
             JOIN users u ON u.id = c.user_id
             JOIN courses cr ON cr.id = c.course_id
             WHERE c.user_id = :uid AND c.course_id = :cid
             LIMIT 1'
        );
        $existingStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $existing = $existingStmt->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            return $existing;
        }

        $elig = $this->evaluateEligibility($userId, $courseId);
        if (!$elig['eligible']) {
            throw new RuntimeException(
                sprintf(
                    'Certificate locked: complete all lessons (%d/%d) and pass all module quizzes (%d/%d).',
                    $elig['completed_lessons'],
                    $elig['total_lessons'],
                    $elig['quizzes_passed'],
                    $elig['quizzes_required']
                ),
                422
            );
        }

        $infoStmt = $this->pdo->prepare(
            'SELECT u.full_name, cr.title, cr.code, cr.duration_label
             FROM users u
             JOIN courses cr ON cr.id = :cid
             WHERE u.id = :uid'
        );
        $infoStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $info = $infoStmt->fetch(PDO::FETCH_ASSOC);
        if (!$info) {
            throw new RuntimeException('Student or course not found.', 404);
        }

        $codePrefix = strtoupper(preg_replace('/[^A-Z0-9]/', '', (string) $info['code']) ?: 'TECH');
        $shortPrefix = substr(str_replace('SSA', '', $codePrefix), 0, 4) ?: 'CERT';
        $certCode = sprintf('SSA-%s-%s%s', date('Y'), $shortPrefix, strtoupper(substr(bin2hex(random_bytes(3)), 0, 4)));
        $issuedIso = gmdate('c');
        $salt = (string) Env::get('CERTIFICATE_HASH_SALT', 'skysoft-academy-default-salt');
        $hash = hash('sha256', implode('|', [$certCode, $userId, $courseId, $issuedIso, $salt]));

        $metadata = [
            'student_name' => $info['full_name'],
            'course_title' => $info['title'],
            'course_code' => $info['code'],
            'duration' => $info['duration_label'],
            'average_quiz_score' => $elig['average_quiz_score'],
            'issuer' => 'SkySoft Academy — School of Technology & Innovation',
            'powered_by' => 'SkySoft Systems',
        ];

        $ins = $this->pdo->prepare(
            'INSERT INTO certificates (user_id, course_id, certificate_code, verification_hash, metadata)
             VALUES (:uid, :cid, :code, :hash, :meta)
             RETURNING id'
        );
        $ins->execute([
            ':uid' => $userId,
            ':cid' => $courseId,
            ':code' => $certCode,
            ':hash' => $hash,
            ':meta' => json_encode($metadata),
        ]);

        // Mark enrollment completed
        $updEnroll = $this->pdo->prepare(
            "UPDATE enrollments
             SET status = 'completed', progress_percent = 100, completed_at = COALESCE(completed_at, NOW())
             WHERE user_id = :uid AND course_id = :cid"
        );
        $updEnroll->execute([':uid' => $userId, ':cid' => $courseId]);

        $existingStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $issued = $existingStmt->fetch(PDO::FETCH_ASSOC) ?: [];

        // Notify graduate via email / SMS
        try {
            $uStmt = $this->pdo->prepare('SELECT email, phone FROM users WHERE id = :id LIMIT 1');
            $uStmt->execute([':id' => $userId]);
            $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);
            if ($uRow) {
                $verifyUrl = rtrim((string) Env::get('FRONTEND_URL', 'https://skysoftacademy.skysoftsystems.co.ke'), '/') . '/verify/' . $certCode;
                NotificationService::sendEmail(
                    (string) $uRow['email'],
                    "Certificate of Competence Issued — {$info['title']}",
                    'Congratulations on Your Graduation!',
                    "<p>Dear <strong>{$info['full_name']}</strong>,</p>
                     <p>Your official SkySoft Academy Certificate of Competence for <strong>{$info['title']}</strong> has been issued.</p>
                     <p><strong>Certificate Code:</strong> {$certCode}<br/><strong>Verify Online:</strong> <a href=\"{$verifyUrl}\">{$verifyUrl}</a></p>"
                );
                NotificationService::sendSms(
                    $uRow['phone'] ?? null,
                    "SkySoft Academy: Congrats {$info['full_name']}! Your certificate {$certCode} for {$info['title']} is ready: {$verifyUrl}"
                );
            }
        } catch (\Throwable) {
            // Non-blocking notification
        }

        return $issued;
    }

    /**
     * Admin manual issuance (bypasses lesson/quiz lock for special accreditation or physical cohort graduation).
     *
     * @return array<string, mixed>
     */
    public function issueManual(int $userId, int $courseId): array
    {
        $existingStmt = $this->pdo->prepare(
            'SELECT c.*, u.full_name AS student_name, cr.title AS course_title, cr.code AS course_code, cr.duration_label
             FROM certificates c
             JOIN users u ON u.id = c.user_id
             JOIN courses cr ON cr.id = c.course_id
             WHERE c.user_id = :uid AND c.course_id = :cid LIMIT 1'
        );
        $existingStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $existing = $existingStmt->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            return $existing;
        }

        $infoStmt = $this->pdo->prepare(
            'SELECT u.full_name, u.email, cr.title, cr.code, cr.duration_label
             FROM users u JOIN courses cr ON cr.id = :cid WHERE u.id = :uid'
        );
        $infoStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        $info = $infoStmt->fetch(PDO::FETCH_ASSOC);
        if (!$info) {
            throw new RuntimeException('Student or course not found.', 404);
        }

        $codePrefix = strtoupper(preg_replace('/[^A-Z0-9]/', '', (string) $info['code']) ?: 'TECH');
        $shortPrefix = substr(str_replace('SSA', '', $codePrefix), 0, 4) ?: 'CERT';
        $certCode = sprintf('SSA-%s-%s%s', date('Y'), $shortPrefix, strtoupper(substr(bin2hex(random_bytes(3)), 0, 4)));
        $issuedIso = gmdate('c');
        $salt = (string) Env::get('CERTIFICATE_HASH_SALT', 'skysoft-academy-default-salt');
        $hash = hash('sha256', implode('|', [$certCode, $userId, $courseId, $issuedIso, $salt]));

        $metadata = [
            'student_name' => $info['full_name'],
            'course_title' => $info['title'],
            'course_code' => $info['code'],
            'duration' => $info['duration_label'],
            'issued_by' => 'Registrar Manual Accreditation',
            'issuer' => 'SkySoft Academy — School of Technology & Innovation',
            'powered_by' => 'SkySoft Systems',
        ];

        $ins = $this->pdo->prepare(
            'INSERT INTO certificates (user_id, course_id, certificate_code, verification_hash, metadata)
             VALUES (:uid, :cid, :code, :hash, :meta)'
        );
        $ins->execute([
            ':uid' => $userId,
            ':cid' => $courseId,
            ':code' => $certCode,
            ':hash' => $hash,
            ':meta' => json_encode($metadata),
        ]);

        $this->pdo->prepare(
            "UPDATE enrollments SET status = 'completed', progress_percent = 100, completed_at = COALESCE(completed_at, NOW())
             WHERE user_id = :uid AND course_id = :cid"
        )->execute([':uid' => $userId, ':cid' => $courseId]);

        $existingStmt->execute([':uid' => $userId, ':cid' => $courseId]);
        return $existingStmt->fetch(PDO::FETCH_ASSOC) ?: [];
    }

    /**
     * Public verification lookup by certificate_code.
     *
     * @return array<string, mixed>|null
     */
    public function findByCode(string $certificateCode): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT
                c.id,
                c.certificate_code,
                c.verification_hash,
                c.issued_at,
                c.metadata,
                u.full_name AS student_name,
                cr.title AS course_title,
                cr.code AS course_code,
                cr.track AS course_track,
                cr.duration_label,
                cr.slug AS course_slug
             FROM certificates c
             JOIN users u ON u.id = c.user_id
             JOIN courses cr ON cr.id = c.course_id
             WHERE UPPER(c.certificate_code) = UPPER(:code)
             LIMIT 1'
        );
        $stmt->execute([':code' => trim($certificateCode)]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $row['metadata'] = is_string($row['metadata']) ? json_decode($row['metadata'], true) : $row['metadata'];
        return $row;
    }

    /**
     * Generate a styled landscape A4 Certificate of Competence PDF (Royal Blue, Crimson Red, Gold & White).
     * Pure PHP PDF 1.4 binary generator with zero external dependencies.
     *
     * @param array<string, mixed> $cert
     */
    public function renderPdfBinary(array $cert): string
    {
        $studentName = self::pdfSafeText((string) ($cert['student_name'] ?? 'SkySoft Scholar'));
        $courseTitle = self::pdfSafeText((string) ($cert['course_title'] ?? 'Short Course'));
        $courseCode = self::pdfSafeText((string) ($cert['course_code'] ?? 'SSA-100'));
        $duration = self::pdfSafeText((string) ($cert['duration_label'] ?? 'Short Course'));
        $certCode = self::pdfSafeText((string) ($cert['certificate_code'] ?? 'SSA-2026-0000'));
        $hash = self::pdfSafeText((string) ($cert['verification_hash'] ?? ''));
        $issuedDate = date('F j, Y', strtotime((string) ($cert['issued_at'] ?? 'now')));
        $frontendUrl = rtrim((string) Env::get('FRONTEND_URL', 'https://skysoftacademy.ac.ke'), '/');
        $verifyUrl = self::pdfSafeText($frontendUrl . '/verify/' . $certCode);

        // Locate untouched logo.jpg for authentic JPEG XObject embedding
        $logoInfo = self::loadLogoJpeg();

        // Landscape A4: 842 x 595 points
        $stream = "";
        // Pure white canvas
        $stream .= "1 1 1 rg 0 0 842 595 re f\n";
        // Outer Primary Royal Blue border (#0033CC -> 0, 0.2, 0.8)
        $stream .= "0 0.20 0.80 RG 10 w 22 22 798 551 re S\n";
        // Inner Vibrant Gold accent border (#FACC15 -> 0.98, 0.80, 0.08)
        $stream .= "0.98 0.80 0.08 RG 2.5 w 34 34 774 527 re S\n";
        // Top Royal Blue Institutional Banner
        $stream .= "0 0.20 0.80 rg 36 462 770 97 re f\n";
        // Gold Accent Strip under Header Banner
        $stream .= "0.98 0.80 0.08 rg 36 455 770 7 re f\n";
        // Crimson Red Crest Ribbon (#D32F2F -> 0.83, 0.18, 0.18)
        $stream .= "0.83 0.18 0.18 rg 640 462 150 97 re f\n";
        // Bottom Deep Navy Verification Footer Strip (#0B1F51 -> 0.04, 0.12, 0.32)
        $stream .= "0.04 0.12 0.32 rg 36 36 770 54 re f\n";

        // Embed untouched square SkySoft Academy logo on crisp white badge
        $titleX = 62;
        if ($logoInfo !== null) {
            $stream .= "1 1 1 rg 48 471 78 78 re f\n";
            $stream .= "q 74 0 0 74 50 473 cm /Im1 Do Q\n";
            $titleX = 140;
        }

        // Institutional Header Text
        $stream .= "BT /F2 24 Tf 1 1 1 rg {$titleX} 518 Td (SKYSOFT ACADEMY) Tj ET\n";
        $stream .= "BT /F1 10.5 Tf 0.98 0.80 0.08 rg {$titleX} 496 Td (SCHOOL OF TECHNOLOGY & INNOVATION  |  POWERED BY SKYSOFT SYSTEMS) Tj ET\n";
        $stream .= "BT /F2 10 Tf 1 1 1 rg 662 518 Td (OFFICIAL SEAL) Tj ET\n";
        $stream .= "BT /F1 9 Tf 0.98 0.80 0.08 rg 655 500 Td (VERIFIED CREDENTIAL) Tj ET\n";
        $stream .= "BT /F2 9 Tf 1 1 1 rg 658 482 Td ({$certCode}) Tj ET\n";

        // Main Title
        $stream .= "BT /F2 28 Tf 0.04 0.12 0.32 rg 205 404 Td (CERTIFICATE OF COMPETENCE) Tj ET\n";
        $stream .= "BT /F1 13 Tf 0.35 0.40 0.50 rg 305 376 Td (THIS IS TO PROUDLY CERTIFY THAT) Tj ET\n";

        // Student Name (centered approximation)
        $nameX = max(60, (int) (421 - (strlen($studentName) * 7.5)));
        $stream .= "BT /F2 26 Tf 0 0.20 0.80 rg {$nameX} 332 Td ({$studentName}) Tj ET\n";
        // Gold underline beneath student name
        $stream .= "0.98 0.80 0.08 RG 2 w 190 320 m 652 320 l S\n";

        $stream .= "BT /F1 13 Tf 0.20 0.25 0.35 rg 178 292 Td (has successfully completed all coursework, practical assessments, and exams for) Tj ET\n";

        // Course Title
        $courseX = max(60, (int) (421 - (strlen($courseTitle) * 5.2)));
        $stream .= "BT /F2 18 Tf 0.04 0.12 0.32 rg {$courseX} 254 Td ({$courseTitle}) Tj ET\n";

        // Crimson Red Course Metadata Pill
        $stream .= "0.83 0.18 0.18 rg 270 212 302 26 re f\n";
        $pillText = "{$courseCode}  |  {$duration}  |  Issued {$issuedDate}";
        $pillX = max(278, (int) (421 - (strlen($pillText) * 2.7)));
        $stream .= "BT /F2 10 Tf 1 1 1 rg {$pillX} 221 Td ({$pillText}) Tj ET\n";

        // Signature Lines
        $stream .= "0.04 0.12 0.32 RG 1 w 95 142 m 295 142 l S\n";
        $stream .= "BT /F2 11 Tf 0.04 0.12 0.32 rg 128 126 Td (Eng. Samuel Kariuki) Tj ET\n";
        $stream .= "BT /F1 9 Tf 0.35 0.40 0.50 rg 112 112 Td (Academic Registrar, SkySoft Academy) Tj ET\n";

        $stream .= "0.04 0.12 0.32 RG 1 w 547 142 m 747 142 l S\n";
        $stream .= "BT /F2 11 Tf 0.04 0.12 0.32 rg 585 126 Td (Director of Academics) Tj ET\n";
        $stream .= "BT /F1 9 Tf 0.35 0.40 0.50 rg 582 112 Td (SkySoft Systems Accreditation) Tj ET\n";

        // Footer Verification Hash & URL
        $stream .= "BT /F2 9 Tf 0.98 0.80 0.08 rg 52 70 Td (CRYPTOGRAPHIC VERIFICATION) Tj ET\n";
        $stream .= "BT /F1 8 Tf 1 1 1 rg 52 56 Td (SHA-256 Hash: {$hash}) Tj ET\n";
        $stream .= "BT /F1 8 Tf 0.85 0.90 1 rg 52 44 Td (Verify Online: {$verifyUrl}) Tj ET\n";

        return self::buildPdfDocument($stream, $logoInfo);
    }

    /**
     * @return array{data: string, width: int, height: int}|null
     */
    private static function loadLogoJpeg(): ?array
    {
        $docRoot = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/\\');
        $candidates = array_filter([
            $docRoot !== '' ? $docRoot . '/logo.jpg' : null,
            dirname(__DIR__, 3) . '/logo.jpg',
            dirname(__DIR__, 3) . '/frontend/public/logo.jpg',
            dirname(__DIR__, 2) . '/public/logo.jpg',
        ]);
        foreach ($candidates as $path) {
            if (is_file($path) && is_readable($path)) {
                $size = @getimagesize($path);
                $bytes = @file_get_contents($path);
                if ($size && $bytes !== false && ((int) ($size[2] ?? 0)) === 2) {
                    return ['data' => $bytes, 'width' => (int) $size[0], 'height' => (int) $size[1]];
                }
            }
        }
        return null;
    }

    private static function pdfSafeText(string $text): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        $clean = $ascii !== false ? $ascii : $text;
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $clean);
    }

    /**
     * @param array{data: string, width: int, height: int}|null $logoInfo
     */
    private static function buildPdfDocument(string $contentStream, ?array $logoInfo = null): string
    {
        $objects = [];
        $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        $objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
        $xObjRes = $logoInfo !== null ? ' /XObject << /Im1 7 0 R >>' : '';
        $objects[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>{$xObjRes} >> /Contents 6 0 R >>";
        $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
        $objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
        $objects[6] = "<< /Length " . strlen($contentStream) . " >>\nstream\n" . $contentStream . "endstream";

        if ($logoInfo !== null) {
            $len = strlen($logoInfo['data']);
            $objects[7] = "<< /Type /XObject /Subtype /Image /Width {$logoInfo['width']} /Height {$logoInfo['height']} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {$len} >>\nstream\n" . $logoInfo['data'] . "\nendstream";
        }

        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $num => $body) {
            $offsets[$num] = strlen($pdf);
            $pdf .= "{$num} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $count = count($objects) + 1;
        $pdf .= "xref\n0 {$count}\n0000000000 65535 f \n";
        for ($i = 1; $i < $count; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $pdf .= "trailer\n<< /Size {$count} /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF";

        return $pdf;
    }
}
