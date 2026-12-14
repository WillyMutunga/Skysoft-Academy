<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\NotificationService;
use SkySoft\Services\RateLimitService;

final class CourseController
{
    public function index(Request $request): void
    {
        $pdo = Database::connection();
        $search = trim((string) $request->queryParam('q', ''));
        $track = trim((string) $request->queryParam('track', ''));
        $maxWeeks = $request->queryParam('max_weeks');
        $minFee = $request->queryParam('min_fee');
        $maxFee = $request->queryParam('max_fee');

        $where = ['c.is_published = TRUE'];
        $params = [];

        if ($search !== '') {
            $where[] = '(c.title ILIKE :q OR c.short_description ILIKE :q OR c.track ILIKE :q OR c.code ILIKE :q)';
            $params[':q'] = '%' . $search . '%';
        }
        if ($track !== '' && strtolower($track) !== 'all') {
            $where[] = 'c.track = :track';
            $params[':track'] = $track;
        }
        if ($maxWeeks !== null && is_numeric($maxWeeks)) {
            $where[] = 'c.duration_weeks <= :max_weeks';
            $params[':max_weeks'] = (int) $maxWeeks;
        }
        if ($minFee !== null && is_numeric($minFee)) {
            $where[] = 'c.fee_kes >= :min_fee';
            $params[':min_fee'] = (int) $minFee;
        }
        if ($maxFee !== null && is_numeric($maxFee)) {
            $where[] = 'c.fee_kes <= :max_fee';
            $params[':max_fee'] = (int) $maxFee;
        }

        $sql = 'SELECT
                    c.*,
                    u.full_name AS instructor_name,
                    (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id) AS module_count,
                    (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lesson_count,
                    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status IN (\'active\', \'completed\')) AS enrolled_count
                FROM courses c
                LEFT JOIN users u ON u.id = c.instructor_id
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY c.id ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $courses = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($courses as &$course) {
            $course['outcomes'] = is_string($course['outcomes']) ? json_decode($course['outcomes'], true) : $course['outcomes'];
            $course['study_modes'] = is_string($course['study_modes']) ? json_decode($course['study_modes'], true) : $course['study_modes'];
            $course['fee_kes'] = (int) $course['fee_kes'];
            $course['duration_weeks'] = (int) $course['duration_weeks'];
            $course['module_count'] = (int) $course['module_count'];
            $course['lesson_count'] = (int) $course['lesson_count'];
            $course['enrolled_count'] = (int) $course['enrolled_count'];
        }

        Response::json([
            'success' => true,
            'courses' => $courses,
        ]);
    }

    public function show(Request $request): void
    {
        $slug = (string) ($request->params['slug'] ?? '');
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT c.*, u.full_name AS instructor_name, u.email AS instructor_email
             FROM courses c
             LEFT JOIN users u ON u.id = c.instructor_id
             WHERE c.slug = :slug
             LIMIT 1'
        );
        $stmt->execute([':slug' => $slug]);
        $course = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$course) {
            Response::error('Course not found.', 404);
        }

        $isStaff = $request->user && in_array($request->user['role'], ['admin', 'instructor'], true);
        if (!$course['is_published'] && !$isStaff) {
            Response::error('Course not found.', 404);
        }

        $course['outcomes'] = is_string($course['outcomes']) ? json_decode($course['outcomes'], true) : $course['outcomes'];
        $course['study_modes'] = is_string($course['study_modes']) ? json_decode($course['study_modes'], true) : $course['study_modes'];
        $course['fee_kes'] = (int) $course['fee_kes'];
        $course['duration_weeks'] = (int) $course['duration_weeks'];

        $modStmt = $pdo->prepare(
            'SELECT id, title, description, sort_order, pass_score_percent,
                    (SELECT COUNT(*) FROM quiz_questions q WHERE q.module_id = modules.id) AS quiz_count
             FROM modules
             WHERE course_id = :cid
             ORDER BY sort_order ASC, id ASC'
        );
        $modStmt->execute([':cid' => (int) $course['id']]);
        $modules = $modStmt->fetchAll(PDO::FETCH_ASSOC);

        // Expose video_url & reading_markdown ONLY for lessons flagged is_free_preview = TRUE
        $lessonStmt = $pdo->prepare(
            'SELECT id, module_id, title, content_type, duration_minutes, sort_order, is_free_preview,
                    CASE WHEN is_free_preview = TRUE THEN video_url ELSE NULL END AS preview_video_url,
                    CASE WHEN is_free_preview = TRUE THEN reading_markdown ELSE NULL END AS preview_reading_markdown
             FROM lessons
             WHERE module_id IN (SELECT id FROM modules WHERE course_id = :cid)
             ORDER BY sort_order ASC, id ASC'
        );
        $lessonStmt->execute([':cid' => (int) $course['id']]);
        $lessons = $lessonStmt->fetchAll(PDO::FETCH_ASSOC);

        $lessonsByModule = [];
        foreach ($lessons as $l) {
            $l['is_free_preview'] = (bool) $l['is_free_preview'];
            $lessonsByModule[(int) $l['module_id']][] = $l;
        }
        foreach ($modules as &$m) {
            $m['quiz_count'] = (int) $m['quiz_count'];
            $m['lessons'] = $lessonsByModule[(int) $m['id']] ?? [];
        }
        $course['modules'] = $modules;

        // Reviews & average rating
        $reviews = [];
        try {
            $revStmt = $pdo->prepare(
                'SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS student_name
                 FROM course_reviews r
                 JOIN users u ON u.id = r.user_id
                 WHERE r.course_id = :cid
                 ORDER BY r.created_at DESC LIMIT 30'
            );
            $revStmt->execute([':cid' => (int) $course['id']]);
            $reviews = $revStmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (\Throwable) {
            $reviews = [];
        }

        $avgRating = count($reviews) > 0
            ? round(array_sum(array_map(static fn($r) => (int) $r['rating'], $reviews)) / count($reviews), 1)
            : 5.0;

        $enrollment = null;
        if ($request->user) {
            $enrStmt = $pdo->prepare(
                'SELECT id, status, study_mode, progress_percent, enrolled_at
                 FROM enrollments
                 WHERE user_id = :uid AND course_id = :cid
                 LIMIT 1'
            );
            $enrStmt->execute([
                ':uid' => (int) $request->user['id'],
                ':cid' => (int) $course['id'],
            ]);
            $enrollment = $enrStmt->fetch(PDO::FETCH_ASSOC) ?: null;
        }

        Response::json([
            'success' => true,
            'course' => $course,
            'enrollment' => $enrollment,
            'reviews' => $reviews,
            'average_rating' => $avgRating,
        ]);
    }

    public function submitReview(Request $request): void
    {
        $courseId = (int) ($request->params['courseId'] ?? 0);
        $rating = max(1, min(5, (int) $request->input('rating', 5)));
        $comment = trim((string) $request->input('comment', ''));
        $uid = (int) $request->user['id'];

        if ($courseId <= 0 || strlen($comment) < 5) {
            Response::error('Please provide a rating (1–5) and a brief review comment.', 422);
        }

        $pdo = Database::connection();
        $enrCheck = $pdo->prepare(
            "SELECT id FROM enrollments WHERE user_id = :uid AND course_id = :cid AND status IN ('active', 'completed') LIMIT 1"
        );
        $enrCheck->execute([':uid' => $uid, ':cid' => $courseId]);
        if (!$enrCheck->fetchColumn() && !in_array($request->user['role'], ['admin', 'instructor'], true)) {
            Response::error('Only enrolled students can submit a course review.', 403);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO course_reviews (course_id, user_id, rating, comment)
             VALUES (:cid, :uid, :rating, :comment)
             ON CONFLICT (course_id, user_id)
             DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = NOW()
             RETURNING *'
        );
        $stmt->execute([
            ':cid' => $courseId,
            ':uid' => $uid,
            ':rating' => $rating,
            ':comment' => $comment,
        ]);

        Response::json([
            'success' => true,
            'message' => 'Thank you! Your course review has been published.',
            'review' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function submitContact(Request $request): void
    {
        RateLimitService::enforce('contact:' . $request->ip(), 6, 600);

        $fullName = trim((string) $request->input('full_name', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $phone = trim((string) $request->input('phone', ''));
        $courseInterest = trim((string) $request->input('course_interest', 'General Admissions'));
        $message = trim((string) $request->input('message', ''));

        if (strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($message) < 10) {
            Response::error('Please enter your full name, valid email, and inquiry message (min 10 chars).', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO contact_inquiries (full_name, email, phone, course_interest, message)
             VALUES (:name, :email, :phone, :course, :msg) RETURNING *'
        );
        $stmt->execute([
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone ?: null,
            ':course' => $courseInterest,
            ':msg' => $message,
        ]);
        $inquiry = $stmt->fetch(PDO::FETCH_ASSOC);

        NotificationService::sendEmail(
            $email,
            'We Received Your SkySoft Academy Inquiry',
            "Thank you for contacting SkySoft Academy, {$fullName}",
            "<p>Our Admissions Team has received your inquiry regarding <strong>{$courseInterest}</strong> and will respond shortly.</p>"
        );

        Response::json([
            'success' => true,
            'message' => 'Your inquiry has been submitted! SkySoft Academy Admissions will contact you shortly.',
            'inquiry' => $inquiry,
        ], 201);
    }

    public function publicSettings(Request $request): void
    {
        $defaults = [
            'academy_name' => 'SkySoft Academy — School of Technology & Innovation',
            'support_phone' => '+254 700 123 456',
            'whatsapp_number' => '254700123456',
            'support_email' => 'admissions@skysoftsystems.co.ke',
            'website_url' => 'https://skysoftacademy.skysoftsystems.co.ke',
            'campus_address' => 'SkySoft Innovation Hub, Westlands, Nairobi, Kenya',
            'paybill_number' => '522533',
        ];

        try {
            $pdo = Database::connection();
            $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $r) {
                $defaults[$r['setting_key']] = $r['setting_value'];
            }
        } catch (\Throwable) {
            // fallback to defaults
        }

        Response::json(['success' => true, 'settings' => $defaults]);
    }
}
