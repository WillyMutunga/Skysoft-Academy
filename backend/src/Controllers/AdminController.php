<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\AuditLogService;
use SkySoft\Services\CertificateService;
use SkySoft\Services\MpesaService;
use SkySoft\Services\UploadService;

final class AdminController
{
    public function overview(Request $request): void
    {
        $pdo = Database::connection();

        $revStmt = $pdo->query(
            "SELECT
                COALESCE(SUM(amount_kes) FILTER (WHERE status = 'completed'), 0) AS total_revenue_kes,
                COUNT(*) FILTER (WHERE status = 'completed') AS completed_payments,
                COUNT(*) FILTER (WHERE status IN ('pending', 'pending_verification')) AS pending_payments,
                COUNT(*) FILTER (WHERE status IN ('failed', 'cancelled', 'timeout')) AS failed_payments
             FROM mpesa_transactions"
        );
        $rev = $revStmt->fetch(PDO::FETCH_ASSOC);

        $countsStmt = $pdo->query(
            "SELECT
                (SELECT COUNT(*) FROM courses) AS total_courses,
                (SELECT COUNT(*) FROM courses WHERE is_published = TRUE) AS published_courses,
                (SELECT COUNT(*) FROM users WHERE role = 'student') AS total_students,
                (SELECT COUNT(*) FROM enrollments WHERE status IN ('active', 'completed')) AS active_enrollments,
                (SELECT COUNT(*) FROM certificates) AS certificates_issued"
        );
        $counts = $countsStmt->fetch(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'metrics' => array_merge(
                array_map('intval', $rev ?: []),
                array_map('intval', $counts ?: [])
            ),
        ]);
    }

    public function listCourses(Request $request): void
    {
        $pdo = Database::connection();
        $isInstructorOnly = ($request->user['role'] ?? '') === 'instructor';

        if ($isInstructorOnly) {
            $stmt = $pdo->prepare(
                "SELECT c.*, u.full_name AS instructor_name,
                        (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id) AS module_count,
                        (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lesson_count,
                        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status IN ('active','completed')) AS enrolled_count
                 FROM courses c
                 LEFT JOIN users u ON u.id = c.instructor_id
                 WHERE c.instructor_id = :inst
                 ORDER BY c.id DESC"
            );
            $stmt->execute([':inst' => (int) $request->user['id']]);
            $courses = $stmt->fetchAll(PDO::FETCH_ASSOC);
        } else {
            $stmt = $pdo->query(
                "SELECT c.*, u.full_name AS instructor_name,
                        (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id) AS module_count,
                        (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lesson_count,
                        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status IN ('active','completed')) AS enrolled_count
                 FROM courses c
                 LEFT JOIN users u ON u.id = c.instructor_id
                 ORDER BY c.id DESC"
            );
            $courses = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }

        foreach ($courses as &$course) {
            $course['outcomes'] = is_string($course['outcomes']) ? json_decode($course['outcomes'], true) : $course['outcomes'];
            $course['study_modes'] = is_string($course['study_modes']) ? json_decode($course['study_modes'], true) : $course['study_modes'];
            $course['fee_kes'] = (int) $course['fee_kes'];
            $course['duration_weeks'] = (int) $course['duration_weeks'];
            $course['is_published'] = (bool) $course['is_published'];

            // Fetch nested modules, lessons, resources, and quiz questions for curriculum builder
            $mStmt = $pdo->prepare('SELECT * FROM modules WHERE course_id = :cid ORDER BY sort_order ASC, id ASC');
            $mStmt->execute([':cid' => (int) $course['id']]);
            $modules = $mStmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($modules as &$mod) {
                $lStmt = $pdo->prepare('SELECT * FROM lessons WHERE module_id = :mid ORDER BY sort_order ASC, id ASC');
                $lStmt->execute([':mid' => (int) $mod['id']]);
                $lessons = $lStmt->fetchAll(PDO::FETCH_ASSOC);
                foreach ($lessons as &$les) {
                    $rStmt = $pdo->prepare('SELECT * FROM lesson_resources WHERE lesson_id = :lid ORDER BY id ASC');
                    $rStmt->execute([':lid' => (int) $les['id']]);
                    $les['resources'] = $rStmt->fetchAll(PDO::FETCH_ASSOC);
                }
                $mod['lessons'] = $lessons;

                $qStmt = $pdo->prepare('SELECT * FROM quiz_questions WHERE module_id = :mid ORDER BY sort_order ASC, id ASC');
                $qStmt->execute([':mid' => (int) $mod['id']]);
                $qs = $qStmt->fetchAll(PDO::FETCH_ASSOC);
                foreach ($qs as &$q) {
                    $q['options'] = is_string($q['options']) ? json_decode($q['options'], true) : $q['options'];
                }
                $mod['quiz_questions'] = $qs;
            }
            $course['modules'] = $modules;
        }

        Response::json([
            'success' => true,
            'courses' => $courses,
        ]);
    }

    public function createCourse(Request $request): void
    {
        $title = trim((string) $request->input('title', ''));
        $track = trim((string) $request->input('track', 'Full-Stack Web Development'));
        $shortDesc = trim((string) $request->input('short_description', ''));
        $description = trim((string) $request->input('description', $shortDesc));
        $durationWeeks = max(1, (int) $request->input('duration_weeks', 6));
        $feeKes = max(0, (int) $request->input('fee_kes', 15000));
        $level = trim((string) $request->input('level', 'Beginner to Intermediate'));
        $isPublished = (bool) $request->input('is_published', false);
        $outcomes = $request->input('outcomes', []);
        $studyModes = $request->input('study_modes', ['Day (Physical)', 'Evening (Online)', 'Weekend (Hybrid)']);

        if (strlen($title) < 4) {
            Response::error('Course title must be at least 4 characters.', 422);
        }

        $slug = strtolower(trim((string) preg_replace('/[^A-Za-z0-9]+/', '-', $title), '-'));
        $code = trim((string) $request->input('code', ''));
        if ($code === '') {
            $code = 'SSA-' . strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $track) ?: 'TECH', 0, 4)) . '-' . random_int(200, 999);
        }

        $instructorId = $request->input('instructor_id') ? (int) $request->input('instructor_id') : (int) $request->user['id'];
        $thumbnailUrl = trim((string) $request->input('thumbnail_url', '')) ?: null;

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO courses (
                slug, code, title, track, short_description, description,
                outcomes, study_modes, duration_weeks, duration_label,
                fee_kes, level, thumbnail_url, instructor_id, is_published
             ) VALUES (
                :slug, :code, :title, :track, :sdesc, :desc,
                :outcomes, :modes, :weeks, :dlabel,
                :fee, :level, :thumb, :inst, :pub
             ) RETURNING *'
        );
        $stmt->execute([
            ':slug' => $slug . '-' . random_int(10, 99),
            ':code' => strtoupper($code),
            ':title' => $title,
            ':track' => $track,
            ':sdesc' => $shortDesc ?: $title,
            ':desc' => $description ?: $shortDesc,
            ':outcomes' => json_encode(is_array($outcomes) ? $outcomes : []),
            ':modes' => json_encode(is_array($studyModes) ? $studyModes : ['Evening (Online)']),
            ':weeks' => $durationWeeks,
            ':dlabel' => $durationWeeks . ' Weeks',
            ':fee' => $feeKes,
            ':level' => $level,
            ':thumb' => $thumbnailUrl,
            ':inst' => $instructorId,
            ':pub' => $isPublished ? 'true' : 'false',
        ]);
        $course = $stmt->fetch(PDO::FETCH_ASSOC);
        AuditLogService::record((int) $request->user['id'], 'course.create', 'course', $course['id'] ?? null, ['title' => $title], $request->ip());

        Response::json([
            'success' => true,
            'course' => $course,
        ], 201);
    }

    public function updateCourse(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();

        $existing = $pdo->prepare('SELECT * FROM courses WHERE id = :id LIMIT 1');
        $existing->execute([':id' => $id]);
        $course = $existing->fetch(PDO::FETCH_ASSOC);
        if (!$course) {
            Response::error('Course not found.', 404);
        }

        $title = trim((string) $request->input('title', $course['title']));
        $track = trim((string) $request->input('track', $course['track']));
        $shortDesc = trim((string) $request->input('short_description', $course['short_description']));
        $description = trim((string) $request->input('description', $course['description']));
        $durationWeeks = max(1, (int) $request->input('duration_weeks', $course['duration_weeks']));
        $feeKes = max(0, (int) $request->input('fee_kes', $course['fee_kes']));
        $level = trim((string) $request->input('level', $course['level']));
        $isPublished = $request->input('is_published', $course['is_published']);
        $outcomes = $request->input('outcomes', json_decode((string) $course['outcomes'], true));
        $studyModes = $request->input('study_modes', json_decode((string) $course['study_modes'], true));

        $instructorId = $request->input('instructor_id') !== null && $request->input('instructor_id') !== ''
            ? (int) $request->input('instructor_id')
            : ($course['instructor_id'] ? (int) $course['instructor_id'] : null);
        $thumbnailUrl = $request->input('thumbnail_url') !== null
            ? (trim((string) $request->input('thumbnail_url')) ?: null)
            : ($course['thumbnail_url'] ?? null);

        $stmt = $pdo->prepare(
            'UPDATE courses
             SET code = :code, title = :title, track = :track, short_description = :sdesc, description = :desc,
                 duration_weeks = :weeks, duration_label = :dlabel, fee_kes = :fee,
                 level = :level, thumbnail_url = :thumb, instructor_id = :inst, is_published = :pub, outcomes = :outcomes, study_modes = :modes
             WHERE id = :id
             RETURNING *'
        );
        $stmt->execute([
            ':code' => strtoupper(trim((string) $request->input('code', $course['code']))),
            ':title' => $title,
            ':track' => $track,
            ':sdesc' => $shortDesc,
            ':desc' => $description,
            ':weeks' => $durationWeeks,
            ':dlabel' => $durationWeeks . ' Weeks',
            ':fee' => $feeKes,
            ':level' => $level,
            ':thumb' => $thumbnailUrl,
            ':inst' => $instructorId,
            ':pub' => $isPublished ? 'true' : 'false',
            ':outcomes' => json_encode(is_array($outcomes) ? $outcomes : []),
            ':modes' => json_encode(is_array($studyModes) ? $studyModes : []),
            ':id' => $id,
        ]);

        AuditLogService::record((int) $request->user['id'], 'course.update', 'course', $id, ['title' => $title, 'fee_kes' => $feeKes], $request->ip());

        Response::json([
            'success' => true,
            'course' => $stmt->fetch(PDO::FETCH_ASSOC),
        ]);
    }

    public function deleteCourse(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();

        $txCheck = $pdo->prepare('SELECT COUNT(*) FROM mpesa_transactions WHERE course_id = :id');
        $txCheck->execute([':id' => $id]);
        if ((int) $txCheck->fetchColumn() > 0) {
            Response::error('Cannot delete a course that has M-Pesa payment records. Unpublish it instead to archive.', 409);
        }

        $certCheck = $pdo->prepare('SELECT COUNT(*) FROM certificates WHERE course_id = :id');
        $certCheck->execute([':id' => $id]);
        if ((int) $certCheck->fetchColumn() > 0) {
            Response::error('Cannot delete a course with issued certificates. Unpublish it instead.', 409);
        }

        $stmt = $pdo->prepare('DELETE FROM courses WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Course not found.', 404);
        }

        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function togglePublish(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE courses SET is_published = NOT is_published WHERE id = :id RETURNING id, title, is_published'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Course not found.', 404);
        }

        Response::json([
            'success' => true,
            'course' => $row,
        ]);
    }

    public function createModule(Request $request): void
    {
        $courseId = (int) ($request->params['courseId'] ?? 0);
        $title = trim((string) $request->input('title', ''));
        $description = trim((string) $request->input('description', ''));
        $passScore = max(50, min(100, (int) $request->input('pass_score_percent', 70)));

        if ($title === '') {
            Response::error('Module title is required.', 422);
        }

        $pdo = Database::connection();
        $orderStmt = $pdo->prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM modules WHERE course_id = :cid');
        $orderStmt->execute([':cid' => $courseId]);
        $nextOrder = (int) $orderStmt->fetchColumn();

        $stmt = $pdo->prepare(
            'INSERT INTO modules (course_id, title, description, sort_order, pass_score_percent)
             VALUES (:cid, :title, :desc, :ord, :pass) RETURNING *'
        );
        $stmt->execute([
            ':cid' => $courseId,
            ':title' => $title,
            ':desc' => $description,
            ':ord' => $nextOrder,
            ':pass' => $passScore,
        ]);

        Response::json([
            'success' => true,
            'module' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function updateModule(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $cur = $pdo->prepare('SELECT * FROM modules WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $mod = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$mod) {
            Response::error('Module not found.', 404);
        }

        $title = trim((string) $request->input('title', $mod['title']));
        $description = trim((string) $request->input('description', (string) $mod['description']));
        $passScore = max(50, min(100, (int) $request->input('pass_score_percent', $mod['pass_score_percent'])));

        $stmt = $pdo->prepare(
            'UPDATE modules SET title = :title, description = :desc, pass_score_percent = :pass WHERE id = :id RETURNING *'
        );
        $stmt->execute([':title' => $title, ':desc' => $description, ':pass' => $passScore, ':id' => $id]);

        Response::json(['success' => true, 'module' => $stmt->fetch(PDO::FETCH_ASSOC)]);
    }

    public function deleteModule(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM modules WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Module not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function createLesson(Request $request): void
    {
        $moduleId = (int) ($request->params['moduleId'] ?? 0);
        $title = trim((string) $request->input('title', ''));
        $contentType = (string) $request->input('content_type', 'reading');
        $videoUrl = trim((string) $request->input('video_url', '')) ?: null;
        $reading = trim((string) $request->input('reading_markdown', ''));
        $duration = max(5, (int) $request->input('duration_minutes', 25));
        $isPreview = (bool) $request->input('is_free_preview', false);

        if ($title === '') {
            Response::error('Lesson title is required.', 422);
        }
        if (!in_array($contentType, ['video', 'reading', 'project'], true)) {
            $contentType = 'reading';
        }

        $pdo = Database::connection();
        $orderStmt = $pdo->prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM lessons WHERE module_id = :mid');
        $orderStmt->execute([':mid' => $moduleId]);
        $nextOrder = (int) $orderStmt->fetchColumn();

        $stmt = $pdo->prepare(
            'INSERT INTO lessons (module_id, title, content_type, video_url, reading_markdown, duration_minutes, sort_order, is_free_preview)
             VALUES (:mid, :title, :ctype, :vurl, :notes, :dur, :ord, :prev) RETURNING *'
        );
        $stmt->execute([
            ':mid' => $moduleId,
            ':title' => $title,
            ':ctype' => $contentType,
            ':vurl' => $videoUrl,
            ':notes' => $reading ?: "## {$title}\n\nStructured lesson notes.",
            ':dur' => $duration,
            ':ord' => $nextOrder,
            ':prev' => $isPreview ? 'true' : 'false',
        ]);

        Response::json([
            'success' => true,
            'lesson' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function updateLesson(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $cur = $pdo->prepare('SELECT * FROM lessons WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $les = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$les) {
            Response::error('Lesson not found.', 404);
        }

        $title = trim((string) $request->input('title', $les['title']));
        $contentType = (string) $request->input('content_type', $les['content_type']);
        if (!in_array($contentType, ['video', 'reading', 'project'], true)) {
            $contentType = $les['content_type'];
        }
        $videoUrl = trim((string) $request->input('video_url', (string) ($les['video_url'] ?? ''))) ?: null;
        $reading = trim((string) $request->input('reading_markdown', (string) $les['reading_markdown']));
        $duration = max(5, (int) $request->input('duration_minutes', $les['duration_minutes']));
        $isPreview = $request->input('is_free_preview', $les['is_free_preview']);

        $stmt = $pdo->prepare(
            'UPDATE lessons SET title = :title, content_type = :ctype, video_url = :vurl, reading_markdown = :notes, duration_minutes = :dur, is_free_preview = :prev WHERE id = :id RETURNING *'
        );
        $stmt->execute([
            ':title' => $title,
            ':ctype' => $contentType,
            ':vurl' => $videoUrl,
            ':notes' => $reading,
            ':dur' => $duration,
            ':prev' => $isPreview ? 'true' : 'false',
            ':id' => $id,
        ]);

        Response::json(['success' => true, 'lesson' => $stmt->fetch(PDO::FETCH_ASSOC)]);
    }

    public function deleteLesson(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM lessons WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Lesson not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function createResource(Request $request): void
    {
        $lessonId = (int) ($request->params['lessonId'] ?? 0);
        $title = trim((string) $request->input('title', ''));
        $fileUrl = trim((string) $request->input('file_url', ''));
        $fileType = strtoupper(trim((string) $request->input('file_type', 'PDF')));
        $fileSize = trim((string) $request->input('file_size_label', '1.0 MB'));

        if ($title === '' || $fileUrl === '') {
            Response::error('Resource title and file URL are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO lesson_resources (lesson_id, title, file_url, file_type, file_size_label)
             VALUES (:lid, :title, :url, :ftype, :fsize) RETURNING *'
        );
        $stmt->execute([
            ':lid' => $lessonId,
            ':title' => $title,
            ':url' => $fileUrl,
            ':ftype' => $fileType,
            ':fsize' => $fileSize,
        ]);

        Response::json([
            'success' => true,
            'resource' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function deleteResource(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM lesson_resources WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Resource not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function createQuestion(Request $request): void
    {
        $moduleId = (int) ($request->params['moduleId'] ?? 0);
        $questionText = trim((string) $request->input('question_text', ''));
        $options = $request->input('options', []);
        $correctIdx = (int) $request->input('correct_option_index', 0);
        $explanation = trim((string) $request->input('explanation', ''));

        if ($questionText === '' || !is_array($options) || count($options) < 2) {
            Response::error('Question text and at least 2 options are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO quiz_questions (module_id, question_text, options, correct_option_index, explanation)
             VALUES (:mid, :q, :opts, :idx, :exp) RETURNING *'
        );
        $stmt->execute([
            ':mid' => $moduleId,
            ':q' => $questionText,
            ':opts' => json_encode(array_values($options)),
            ':idx' => $correctIdx,
            ':exp' => $explanation,
        ]);

        Response::json([
            'success' => true,
            'question' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function updateQuestion(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $cur = $pdo->prepare('SELECT * FROM quiz_questions WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $q = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$q) {
            Response::error('Quiz question not found.', 404);
        }

        $questionText = trim((string) $request->input('question_text', $q['question_text']));
        $options = $request->input('options', json_decode((string) $q['options'], true));
        $correctIdx = (int) $request->input('correct_option_index', $q['correct_option_index']);
        $explanation = trim((string) $request->input('explanation', (string) ($q['explanation'] ?? '')));

        $stmt = $pdo->prepare(
            'UPDATE quiz_questions SET question_text = :q, options = :opts, correct_option_index = :idx, explanation = :exp WHERE id = :id RETURNING *'
        );
        $stmt->execute([
            ':q' => $questionText,
            ':opts' => json_encode(array_values(is_array($options) ? $options : [])),
            ':idx' => $correctIdx,
            ':exp' => $explanation,
            ':id' => $id,
        ]);

        Response::json(['success' => true, 'question' => $stmt->fetch(PDO::FETCH_ASSOC)]);
    }

    public function deleteQuestion(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM quiz_questions WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Quiz question not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function paymentLedger(Request $request): void
    {
        $pdo = Database::connection();
        $statusFilter = trim((string) $request->queryParam('status', ''));

        $where = [];
        $params = [];
        if ($statusFilter !== '' && $statusFilter !== 'all') {
            $where[] = 't.status = :status';
            $params[':status'] = $statusFilter;
        }

        $sql = 'SELECT
                    t.*,
                    u.full_name AS student_name,
                    u.email AS student_email,
                    c.title AS course_title,
                    c.code AS course_code
                FROM mpesa_transactions t
                JOIN users u ON u.id = t.user_id
                JOIN courses c ON c.id = t.course_id'
            . (!empty($where) ? ' WHERE ' . implode(' AND ', $where) : '')
            . ' ORDER BY t.created_at DESC LIMIT 200';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $transactions = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $totalsStmt = $pdo->query(
            "SELECT
                COALESCE(SUM(amount_kes) FILTER (WHERE status = 'completed'), 0) AS confirmed_revenue_kes,
                COALESCE(SUM(amount_kes) FILTER (WHERE status IN ('pending', 'pending_verification')), 0) AS pending_revenue_kes,
                COUNT(*) AS total_attempts,
                COUNT(*) FILTER (WHERE status = 'completed') AS confirmed_count
             FROM mpesa_transactions"
        );
        $totals = $totalsStmt->fetch(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'totals' => array_map('intval', $totals ?: []),
            'transactions' => $transactions,
        ]);
    }

    public function confirmPayment(Request $request): void
    {
        $txId = (int) ($request->params['id'] ?? 0);
        try {
            $tx = (new MpesaService())->confirmManualPayment($txId);
            Response::json([
                'success' => true,
                'message' => 'Payment confirmed and student enrollment activated.',
                'transaction' => $tx,
            ]);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 400);
        }
    }

    public function rejectPayment(Request $request): void
    {
        $txId = (int) ($request->params['id'] ?? 0);
        $reason = trim((string) $request->input('reason', 'Payment rejected by SkySoft Academy Finance.'));
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "UPDATE mpesa_transactions
             SET status = 'failed', result_desc = :reason, updated_at = NOW()
             WHERE id = :id AND status <> 'completed'
             RETURNING *"
        );
        $stmt->execute([':reason' => $reason, ':id' => $txId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Transaction not found or already completed.', 404);
        }
        Response::json(['success' => true, 'transaction' => $row]);
    }

    public function deletePayment(Request $request): void
    {
        $txId = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $check = $pdo->prepare('SELECT status FROM mpesa_transactions WHERE id = :id LIMIT 1');
        $check->execute([':id' => $txId]);
        $status = $check->fetchColumn();
        if ($status === false) {
            Response::error('Transaction not found.', 404);
        }
        if ($status === 'completed') {
            Response::error('Completed financial receipts cannot be deleted for audit compliance.', 409);
        }

        $del = $pdo->prepare('DELETE FROM mpesa_transactions WHERE id = :id');
        $del->execute([':id' => $txId]);
        Response::json(['success' => true, 'deleted_id' => $txId]);
    }

    public function listEnrollments(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            "SELECT
                e.*,
                u.full_name AS student_name,
                u.email AS student_email,
                u.phone AS student_phone,
                c.title AS course_title,
                c.code AS course_code,
                c.slug AS course_slug,
                COALESCE((
                    SELECT ROUND(AVG(qa.score_percent))::int
                    FROM quiz_attempts qa
                    JOIN modules m ON m.id = qa.module_id
                    WHERE qa.user_id = e.user_id AND m.course_id = e.course_id
                ), 0) AS avg_quiz_score,
                (SELECT cert.certificate_code FROM certificates cert WHERE cert.user_id = e.user_id AND cert.course_id = e.course_id LIMIT 1) AS certificate_code
             FROM enrollments e
             JOIN users u ON u.id = e.user_id
             JOIN courses c ON c.id = e.course_id
             ORDER BY e.enrolled_at DESC"
        );
        $enrollments = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $studentsStmt = $pdo->query(
            "SELECT id, full_name, email, phone, role FROM users ORDER BY full_name ASC"
        );
        $users = $studentsStmt->fetchAll(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'enrollments' => $enrollments,
            'users' => $users,
        ]);
    }

    public function grantEnrollment(Request $request): void
    {
        $userId = (int) $request->input('user_id', 0);
        $courseId = (int) $request->input('course_id', 0);
        $studyMode = trim((string) $request->input('study_mode', 'Evening (Online)'));

        if ($userId <= 0 || $courseId <= 0) {
            Response::error('user_id and course_id are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "INSERT INTO enrollments (user_id, course_id, study_mode, status, access_source)
             VALUES (:uid, :cid, :mode, 'active', 'admin_grant')
             ON CONFLICT (user_id, course_id)
             DO UPDATE SET status = 'active', access_source = 'admin_grant', study_mode = EXCLUDED.study_mode, updated_at = NOW()
             RETURNING *"
        );
        $stmt->execute([
            ':uid' => $userId,
            ':cid' => $courseId,
            ':mode' => $studyMode,
        ]);

        Response::json([
            'success' => true,
            'message' => 'Course access granted successfully.',
            'enrollment' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function updateEnrollmentStatus(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $status = (string) $request->input('status', '');

        if (!in_array($status, ['active', 'revoked', 'completed', 'pending'], true)) {
            Response::error('Invalid enrollment status.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE enrollments SET status = :status, updated_at = NOW() WHERE id = :id RETURNING *'
        );
        $stmt->execute([':status' => $status, ':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Enrollment not found.', 404);
        }

        Response::json([
            'success' => true,
            'enrollment' => $row,
        ]);
    }

    public function deleteEnrollment(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM enrollments WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Enrollment not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function listUsers(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            "SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at,
                    (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id) AS enrollment_count,
                    (SELECT COUNT(*) FROM certificates c WHERE c.user_id = u.id) AS certificate_count
             FROM users u
             ORDER BY u.id DESC"
        );
        Response::json(['success' => true, 'users' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function createUser(Request $request): void
    {
        $fullName = trim((string) $request->input('full_name', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $phone = trim((string) $request->input('phone', '')) ?: null;
        $role = (string) $request->input('role', 'student');
        $password = (string) $request->input('password', 'Password123!');

        if (strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid full name and email are required.', 422);
        }
        if (!in_array($role, ['student', 'instructor', 'admin'], true)) {
            Response::error('Invalid role.', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters.', 422);
        }

        $pdo = Database::connection();
        $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:email) LIMIT 1');
        $dup->execute([':email' => $email]);
        if ($dup->fetchColumn() !== false) {
            Response::error('A user with this email already exists.', 409);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
             VALUES (:name, :email, :phone, :hash, :role, TRUE)
             RETURNING id, full_name, email, phone, role, is_active, created_at'
        );
        $stmt->execute([
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
            ':hash' => password_hash($password, PASSWORD_BCRYPT),
            ':role' => $role,
        ]);

        Response::json(['success' => true, 'user' => $stmt->fetch(PDO::FETCH_ASSOC)], 201);
    }

    public function updateUser(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $cur = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $u = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$u) {
            Response::error('User not found.', 404);
        }

        $fullName = trim((string) $request->input('full_name', $u['full_name']));
        $email = strtolower(trim((string) $request->input('email', $u['email'])));
        $phone = trim((string) $request->input('phone', (string) ($u['phone'] ?? ''))) ?: null;
        $role = (string) $request->input('role', $u['role']);
        $isActive = $request->input('is_active', $u['is_active']);
        $newPassword = (string) $request->input('password', '');

        if (!in_array($role, ['student', 'instructor', 'admin'], true)) {
            Response::error('Invalid role.', 422);
        }
        if ($id === (int) $request->user['id'] && !$isActive) {
            Response::error('You cannot deactivate your own active admin account.', 422);
        }

        if ($newPassword !== '') {
            if (strlen($newPassword) < 8) {
                Response::error('New password must be at least 8 characters.', 422);
            }
            $stmt = $pdo->prepare(
                'UPDATE users SET full_name = :name, email = :email, phone = :phone, role = :role, is_active = :active, password_hash = :hash
                 WHERE id = :id RETURNING id, full_name, email, phone, role, is_active, created_at'
            );
            $stmt->execute([
                ':name' => $fullName,
                ':email' => $email,
                ':phone' => $phone,
                ':role' => $role,
                ':active' => $isActive ? 'true' : 'false',
                ':hash' => password_hash($newPassword, PASSWORD_BCRYPT),
                ':id' => $id,
            ]);
        } else {
            $stmt = $pdo->prepare(
                'UPDATE users SET full_name = :name, email = :email, phone = :phone, role = :role, is_active = :active
                 WHERE id = :id RETURNING id, full_name, email, phone, role, is_active, created_at'
            );
            $stmt->execute([
                ':name' => $fullName,
                ':email' => $email,
                ':phone' => $phone,
                ':role' => $role,
                ':active' => $isActive ? 'true' : 'false',
                ':id' => $id,
            ]);
        }

        Response::json(['success' => true, 'user' => $stmt->fetch(PDO::FETCH_ASSOC)]);
    }

    public function deleteUser(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        if ($id === (int) $request->user['id']) {
            Response::error('You cannot delete your own active account.', 422);
        }

        $pdo = Database::connection();
        $txCheck = $pdo->prepare('SELECT COUNT(*) FROM mpesa_transactions WHERE user_id = :id');
        $txCheck->execute([':id' => $id]);
        if ((int) $txCheck->fetchColumn() > 0) {
            Response::error('Cannot delete a user with M-Pesa payment records. Deactivate their account instead.', 409);
        }

        $certCheck = $pdo->prepare('SELECT COUNT(*) FROM certificates WHERE user_id = :id');
        $certCheck->execute([':id' => $id]);
        if ((int) $certCheck->fetchColumn() > 0) {
            Response::error('Cannot delete a user who holds issued certificates. Deactivate their account instead.', 409);
        }

        $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('User not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    // =========================================================================
    // FILE UPLOADS, REORDERING, CERTIFICATES, SUBMISSIONS, INQUIRIES, EXPORTS, AUDITS & SETTINGS
    // =========================================================================

    public function uploadFile(Request $request): void
    {
        if (empty($_FILES['file'])) {
            Response::error('No file uploaded. Attach multipart field "file".', 422);
        }
        $category = (string) ($request->queryParam('category') ?? $_POST['category'] ?? 'resources');
        try {
            $stored = UploadService::store($_FILES['file'], $category);
            AuditLogService::record((int) $request->user['id'], 'file.upload', 'upload', null, $stored, $request->ip());
            Response::json(['success' => true, 'file' => $stored], 201);
        } catch (\Throwable $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public function reorderModule(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $dir = strtolower((string) $request->input('direction', 'up'));
        $pdo = Database::connection();

        $cur = $pdo->prepare('SELECT id, course_id, sort_order FROM modules WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $mod = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$mod) {
            Response::error('Module not found.', 404);
        }

        $siblings = $pdo->prepare('SELECT id, sort_order FROM modules WHERE course_id = :cid ORDER BY sort_order ASC, id ASC');
        $siblings->execute([':cid' => (int) $mod['course_id']]);
        $rows = $siblings->fetchAll(PDO::FETCH_ASSOC);
        self::swapSortOrder($pdo, 'modules', $rows, $id, $dir);

        Response::json(['success' => true]);
    }

    public function reorderLesson(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $dir = strtolower((string) $request->input('direction', 'up'));
        $pdo = Database::connection();

        $cur = $pdo->prepare('SELECT id, module_id, sort_order FROM lessons WHERE id = :id LIMIT 1');
        $cur->execute([':id' => $id]);
        $les = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$les) {
            Response::error('Lesson not found.', 404);
        }

        $siblings = $pdo->prepare('SELECT id, sort_order FROM lessons WHERE module_id = :mid ORDER BY sort_order ASC, id ASC');
        $siblings->execute([':mid' => (int) $les['module_id']]);
        $rows = $siblings->fetchAll(PDO::FETCH_ASSOC);
        self::swapSortOrder($pdo, 'lessons', $rows, $id, $dir);

        Response::json(['success' => true]);
    }

    /**
     * @param list<array{id: mixed, sort_order: mixed}> $rows
     */
    private static function swapSortOrder(PDO $pdo, string $table, array $rows, int $targetId, string $direction): void
    {
        $idx = -1;
        foreach ($rows as $i => $r) {
            if ((int) $r['id'] === $targetId) {
                $idx = $i;
                break;
            }
        }
        $swapIdx = $direction === 'down' ? $idx + 1 : $idx - 1;
        if ($idx < 0 || $swapIdx < 0 || $swapIdx >= count($rows)) {
            return;
        }
        $tmp = $rows[$idx];
        $rows[$idx] = $rows[$swapIdx];
        $rows[$swapIdx] = $tmp;

        $upd = $pdo->prepare("UPDATE {$table} SET sort_order = :ord WHERE id = :id");
        foreach ($rows as $pos => $r) {
            $upd->execute([':ord' => $pos + 1, ':id' => (int) $r['id']]);
        }
    }

    public function listCertificates(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            'SELECT cert.*, u.full_name AS student_name, u.email AS student_email,
                    c.title AS course_title, c.code AS course_code, c.duration_label
             FROM certificates cert
             JOIN users u ON u.id = cert.user_id
             JOIN courses c ON c.id = cert.course_id
             ORDER BY cert.issued_at DESC'
        );
        Response::json(['success' => true, 'certificates' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function issueCertificateManual(Request $request): void
    {
        $userId = (int) $request->input('user_id', 0);
        $courseId = (int) $request->input('course_id', 0);
        if ($userId <= 0 || $courseId <= 0) {
            Response::error('user_id and course_id are required.', 422);
        }
        try {
            $cert = (new CertificateService())->issueManual($userId, $courseId);
            AuditLogService::record((int) $request->user['id'], 'certificate.issue_manual', 'certificate', $cert['id'] ?? null, ['code' => $cert['certificate_code'] ?? ''], $request->ip());
            Response::json(['success' => true, 'certificate' => $cert], 201);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 400);
        }
    }

    public function revokeCertificate(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM certificates WHERE id = :id RETURNING certificate_code');
        $stmt->execute([':id' => $id]);
        $code = $stmt->fetchColumn();
        if (!$code) {
            Response::error('Certificate not found.', 404);
        }
        AuditLogService::record((int) $request->user['id'], 'certificate.revoke', 'certificate', $id, ['code' => $code], $request->ip());
        Response::json(['success' => true, 'revoked_code' => $code]);
    }

    public function listSubmissions(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            'SELECT ps.*, u.full_name AS student_name, u.email AS student_email,
                    l.title AS lesson_title, m.title AS module_title, c.title AS course_title, c.code AS course_code
             FROM project_submissions ps
             JOIN users u ON u.id = ps.user_id
             JOIN lessons l ON l.id = ps.lesson_id
             JOIN modules m ON m.id = l.module_id
             JOIN courses c ON c.id = m.course_id
             ORDER BY ps.submitted_at DESC'
        );
        Response::json(['success' => true, 'submissions' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function gradeSubmission(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $status = (string) $request->input('status', 'approved');
        $score = $request->input('grade_score');
        $feedback = trim((string) $request->input('instructor_feedback', ''));

        if (!in_array($status, ['submitted', 'reviewed', 'approved', 'needs_revision'], true)) {
            Response::error('Invalid submission status.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE project_submissions
             SET status = :status, grade_score = :score, instructor_feedback = :fb,
                 reviewed_by = :rev, reviewed_at = NOW()
             WHERE id = :id RETURNING *'
        );
        $stmt->execute([
            ':status' => $status,
            ':score' => $score !== null && $score !== '' ? max(0, min(100, (int) $score)) : null,
            ':fb' => $feedback ?: null,
            ':rev' => (int) $request->user['id'],
            ':id' => $id,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Submission not found.', 404);
        }

        AuditLogService::record((int) $request->user['id'], 'submission.grade', 'submission', $id, ['status' => $status, 'score' => $score], $request->ip());
        Response::json(['success' => true, 'submission' => $row]);
    }

    public function listInquiries(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query('SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 200');
        Response::json(['success' => true, 'inquiries' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function updateInquiryStatus(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $status = (string) $request->input('status', 'replied');
        if (!in_array($status, ['new', 'replied', 'closed'], true)) {
            Response::error('Invalid inquiry status.', 422);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE contact_inquiries SET status = :st WHERE id = :id RETURNING *');
        $stmt->execute([':st' => $status, ':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Inquiry not found.', 404);
        }
        Response::json(['success' => true, 'inquiry' => $row]);
    }

    public function deleteInquiry(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM contact_inquiries WHERE id = :id RETURNING id');
        $stmt->execute([':id' => $id]);
        if (!$stmt->fetchColumn()) {
            Response::error('Inquiry not found.', 404);
        }
        Response::json(['success' => true, 'deleted_id' => $id]);
    }

    public function listAuditLogs(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            'SELECT a.*, u.full_name AS actor_name, u.email AS actor_email, u.role AS actor_role
             FROM audit_logs a
             LEFT JOIN users u ON u.id = a.user_id
             ORDER BY a.created_at DESC LIMIT 150'
        );
        Response::json(['success' => true, 'logs' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getSettings(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings ORDER BY setting_key ASC')->fetchAll(PDO::FETCH_ASSOC);
        $map = [];
        foreach ($rows as $r) {
            $map[$r['setting_key']] = $r['setting_value'];
        }
        Response::json(['success' => true, 'settings' => $map]);
    }

    public function updateSettings(Request $request): void
    {
        $settings = $request->input('settings', []);
        if (!is_array($settings)) {
            Response::error('Settings payload must be a key-value map.', 422);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO site_settings (setting_key, setting_value, updated_at)
             VALUES (:k, :v, NOW())
             ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()'
        );
        foreach ($settings as $k => $v) {
            if (is_string($k) && $k !== '') {
                $stmt->execute([':k' => substr($k, 0, 80), ':v' => (string) $v]);
            }
        }
        AuditLogService::record((int) $request->user['id'], 'settings.update', 'settings', null, array_keys($settings), $request->ip());
        Response::json(['success' => true, 'message' => 'Platform settings saved.']);
    }

    public function exportPaymentsCsv(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT t.created_at, u.full_name, u.email, c.code, c.title, t.study_mode, t.phone_number,
                    t.amount_kes, t.payment_method, t.checkout_request_id, t.mpesa_receipt_number, t.status
             FROM mpesa_transactions t
             JOIN users u ON u.id = t.user_id
             JOIN courses c ON c.id = t.course_id
             ORDER BY t.created_at DESC'
        )->fetchAll(PDO::FETCH_ASSOC);

        $out = fopen('php://temp', 'r+');
        fputcsv($out, ['Date', 'Student', 'Email', 'Course Code', 'Course Title', 'Study Mode', 'Phone', 'Amount (KES)', 'Channel', 'CheckoutRequestID', 'MpesaReceiptNumber', 'Status']);
        foreach ($rows as $r) {
            fputcsv($out, array_values($r));
        }
        rewind($out);
        $csv = (string) stream_get_contents($out);
        fclose($out);

        Response::csv($csv, 'SkySoft-Academy-Mpesa-Ledger-' . date('Y-m-d') . '.csv');
    }

    public function exportEnrollmentsCsv(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT e.enrolled_at, u.full_name, u.email, u.phone, c.code, c.title, e.study_mode,
                    e.access_source, e.progress_percent, e.status
             FROM enrollments e
             JOIN users u ON u.id = e.user_id
             JOIN courses c ON c.id = e.course_id
             ORDER BY e.enrolled_at DESC'
        )->fetchAll(PDO::FETCH_ASSOC);

        $out = fopen('php://temp', 'r+');
        fputcsv($out, ['Enrolled At', 'Student', 'Email', 'Phone', 'Course Code', 'Course Title', 'Study Mode', 'Source', 'Progress %', 'Status']);
        foreach ($rows as $r) {
            fputcsv($out, array_values($r));
        }
        rewind($out);
        $csv = (string) stream_get_contents($out);
        fclose($out);

        Response::csv($csv, 'SkySoft-Academy-Enrollments-' . date('Y-m-d') . '.csv');
    }
}
