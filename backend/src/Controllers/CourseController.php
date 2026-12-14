<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;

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

        // Only admins/instructors can preview unpublished courses
        $isStaff = $request->user && in_array($request->user['role'], ['admin', 'instructor'], true);
        if (!$course['is_published'] && !$isStaff) {
            Response::error('Course not found.', 404);
        }

        $course['outcomes'] = is_string($course['outcomes']) ? json_decode($course['outcomes'], true) : $course['outcomes'];
        $course['study_modes'] = is_string($course['study_modes']) ? json_decode($course['study_modes'], true) : $course['study_modes'];
        $course['fee_kes'] = (int) $course['fee_kes'];
        $course['duration_weeks'] = (int) $course['duration_weeks'];

        // Fetch modules + lesson outlines (curriculum preview)
        $modStmt = $pdo->prepare(
            'SELECT id, title, description, sort_order, pass_score_percent,
                    (SELECT COUNT(*) FROM quiz_questions q WHERE q.module_id = modules.id) AS quiz_count
             FROM modules
             WHERE course_id = :cid
             ORDER BY sort_order ASC, id ASC'
        );
        $modStmt->execute([':cid' => (int) $course['id']]);
        $modules = $modStmt->fetchAll(PDO::FETCH_ASSOC);

        $lessonStmt = $pdo->prepare(
            'SELECT id, module_id, title, content_type, duration_minutes, sort_order, is_free_preview
             FROM lessons
             WHERE module_id IN (SELECT id FROM modules WHERE course_id = :cid)
             ORDER BY sort_order ASC, id ASC'
        );
        $lessonStmt->execute([':cid' => (int) $course['id']]);
        $lessons = $lessonStmt->fetchAll(PDO::FETCH_ASSOC);

        $lessonsByModule = [];
        foreach ($lessons as $l) {
            $lessonsByModule[(int) $l['module_id']][] = $l;
        }
        foreach ($modules as &$m) {
            $m['quiz_count'] = (int) $m['quiz_count'];
            $m['lessons'] = $lessonsByModule[(int) $m['id']] ?? [];
        }
        $course['modules'] = $modules;

        // Check enrollment status if user is authenticated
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
        ]);
    }
}
