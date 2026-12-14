<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\CertificateService;
use SkySoft\Services\UploadService;

final class StudentController
{
    public function dashboard(Request $request): void
    {
        $uid = (int) $request->user['id'];
        $pdo = Database::connection();

        $enrollStmt = $pdo->prepare(
            "SELECT
                e.id AS enrollment_id,
                e.study_mode,
                e.status,
                e.access_source,
                e.progress_percent,
                e.enrolled_at,
                e.completed_at,
                c.id AS course_id,
                c.slug,
                c.code,
                c.title,
                c.track,
                c.duration_label,
                c.fee_kes,
                u.full_name AS instructor_name,
                (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS total_lessons,
                (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id JOIN modules m ON m.id = l.module_id
                 WHERE m.course_id = c.id AND lp.user_id = :uid AND lp.is_completed = TRUE) AS completed_lessons,
                cert.certificate_code,
                cert.verification_hash,
                cert.issued_at AS certificate_issued_at
             FROM enrollments e
             JOIN courses c ON c.id = e.course_id
             LEFT JOIN users u ON u.id = c.instructor_id
             LEFT JOIN certificates cert ON cert.user_id = e.user_id AND cert.course_id = e.course_id
             WHERE e.user_id = :uid
             ORDER BY e.enrolled_at DESC"
        );
        $enrollStmt->execute([':uid' => $uid]);
        $enrollments = $enrollStmt->fetchAll(PDO::FETCH_ASSOC);

        $receiptStmt = $pdo->prepare(
            "SELECT
                t.id, t.phone_number, t.amount_kes, t.study_mode, t.payment_method,
                t.checkout_request_id, t.mpesa_receipt_number, t.account_reference,
                t.status, t.result_desc, t.transaction_date, t.created_at,
                c.title AS course_title, c.code AS course_code
             FROM mpesa_transactions t
             JOIN courses c ON c.id = t.course_id
             WHERE t.user_id = :uid
             ORDER BY t.created_at DESC"
        );
        $receiptStmt->execute([':uid' => $uid]);
        $receipts = $receiptStmt->fetchAll(PDO::FETCH_ASSOC);

        $certStmt = $pdo->prepare(
            "SELECT cert.*, c.title AS course_title, c.code AS course_code, c.duration_label, c.slug AS course_slug
             FROM certificates cert
             JOIN courses c ON c.id = cert.course_id
             WHERE cert.user_id = :uid
             ORDER BY cert.issued_at DESC"
        );
        $certStmt->execute([':uid' => $uid]);
        $certificates = $certStmt->fetchAll(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'enrollments' => $enrollments,
            'receipts' => $receipts,
            'certificates' => $certificates,
        ]);
    }

    public function learnCourse(Request $request): void
    {
        $slug = (string) ($request->params['courseSlug'] ?? '');
        $uid = (int) $request->user['id'];
        $role = (string) $request->user['role'];
        $pdo = Database::connection();

        $courseStmt = $pdo->prepare(
            'SELECT c.*, u.full_name AS instructor_name
             FROM courses c
             LEFT JOIN users u ON u.id = c.instructor_id
             WHERE c.slug = :slug LIMIT 1'
        );
        $courseStmt->execute([':slug' => $slug]);
        $course = $courseStmt->fetch(PDO::FETCH_ASSOC);

        if (!$course) {
            Response::error('Course not found.', 404);
        }

        $cid = (int) $course['id'];
        $enrStmt = $pdo->prepare(
            'SELECT * FROM enrollments WHERE user_id = :uid AND course_id = :cid LIMIT 1'
        );
        $enrStmt->execute([':uid' => $uid, ':cid' => $cid]);
        $enrollment = $enrStmt->fetch(PDO::FETCH_ASSOC);

        $isStaff = in_array($role, ['admin', 'instructor'], true);
        if (!$isStaff && (!$enrollment || !in_array($enrollment['status'], ['active', 'completed'], true))) {
            Response::error('Active enrollment required to access this classroom.', 403);
        }

        // Load modules
        $modStmt = $pdo->prepare(
            'SELECT id, title, description, sort_order, pass_score_percent
             FROM modules WHERE course_id = :cid ORDER BY sort_order ASC, id ASC'
        );
        $modStmt->execute([':cid' => $cid]);
        $modules = $modStmt->fetchAll(PDO::FETCH_ASSOC);

        // Load lessons + completion status
        $lesStmt = $pdo->prepare(
            'SELECT l.*, COALESCE(lp.is_completed, FALSE) AS is_completed
             FROM lessons l
             JOIN modules m ON m.id = l.module_id
             LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = :uid
             WHERE m.course_id = :cid
             ORDER BY l.sort_order ASC, l.id ASC'
        );
        $lesStmt->execute([':uid' => $uid, ':cid' => $cid]);
        $lessons = $lesStmt->fetchAll(PDO::FETCH_ASSOC);

        // Load downloadable resources
        $resStmt = $pdo->prepare(
            'SELECT r.*
             FROM lesson_resources r
             JOIN lessons l ON l.id = r.lesson_id
             JOIN modules m ON m.id = l.module_id
             WHERE m.course_id = :cid
             ORDER BY r.id ASC'
        );
        $resStmt->execute([':cid' => $cid]);
        $resources = $resStmt->fetchAll(PDO::FETCH_ASSOC);

        $resByLesson = [];
        foreach ($resources as $r) {
            $resByLesson[(int) $r['lesson_id']][] = $r;
        }

        $lessonsByModule = [];
        foreach ($lessons as $l) {
            $l['is_completed'] = (bool) $l['is_completed'];
            $l['resources'] = $resByLesson[(int) $l['id']] ?? [];
            $lessonsByModule[(int) $l['module_id']][] = $l;
        }

        // Load quiz questions (WITHOUT exposing correct_option_index to client)
        $qStmt = $pdo->prepare(
            'SELECT q.id, q.module_id, q.question_text, q.options, q.sort_order
             FROM quiz_questions q
             JOIN modules m ON m.id = q.module_id
             WHERE m.course_id = :cid
             ORDER BY q.sort_order ASC, q.id ASC'
        );
        $qStmt->execute([':cid' => $cid]);
        $questions = $qStmt->fetchAll(PDO::FETCH_ASSOC);

        $qByModule = [];
        foreach ($questions as $q) {
            $q['options'] = is_string($q['options']) ? json_decode($q['options'], true) : $q['options'];
            $qByModule[(int) $q['module_id']][] = $q;
        }

        // Load best quiz attempts & attempt history per module
        $attStmt = $pdo->prepare(
            'SELECT module_id, MAX(score_percent) AS best_score, BOOL_OR(passed) AS passed, COUNT(*) AS attempts_count
             FROM quiz_attempts
             WHERE user_id = :uid AND module_id IN (SELECT id FROM modules WHERE course_id = :cid)
             GROUP BY module_id'
        );
        $attStmt->execute([':uid' => $uid, ':cid' => $cid]);
        $attRows = $attStmt->fetchAll(PDO::FETCH_ASSOC);
        $attByModule = [];
        foreach ($attRows as $ar) {
            $attByModule[(int) $ar['module_id']] = [
                'best_score' => (int) $ar['best_score'],
                'passed' => (bool) $ar['passed'],
                'attempts_count' => (int) $ar['attempts_count'],
            ];
        }

        $histStmt = $pdo->prepare(
            'SELECT id, module_id, score_percent, correct_count, total_questions, passed, attempted_at
             FROM quiz_attempts
             WHERE user_id = :uid AND module_id IN (SELECT id FROM modules WHERE course_id = :cid)
             ORDER BY attempted_at DESC LIMIT 50'
        );
        $histStmt->execute([':uid' => $uid, ':cid' => $cid]);
        $histByModule = [];
        foreach ($histStmt->fetchAll(PDO::FETCH_ASSOC) as $h) {
            $histByModule[(int) $h['module_id']][] = $h;
        }

        // Load student's project submissions for this course
        $subByLesson = [];
        try {
            $subStmt = $pdo->prepare(
                'SELECT ps.* FROM project_submissions ps
                 JOIN lessons l ON l.id = ps.lesson_id
                 JOIN modules m ON m.id = l.module_id
                 WHERE ps.user_id = :uid AND m.course_id = :cid'
            );
            $subStmt->execute([':uid' => $uid, ':cid' => $cid]);
            foreach ($subStmt->fetchAll(PDO::FETCH_ASSOC) as $sub) {
                $subByLesson[(int) $sub['lesson_id']] = $sub;
            }
        } catch (\Throwable) {
            // table may not exist pre-migration
        }

        foreach ($modules as &$mod) {
            $mid = (int) $mod['id'];
            $modLessons = $lessonsByModule[$mid] ?? [];
            foreach ($modLessons as &$ml) {
                $ml['submission'] = $subByLesson[(int) $ml['id']] ?? null;
            }
            $mod['lessons'] = $modLessons;
            $mod['quiz_questions'] = $qByModule[$mid] ?? [];
            $mod['quiz_summary'] = $attByModule[$mid] ?? ['best_score' => 0, 'passed' => false, 'attempts_count' => 0];
            $mod['quiz_history'] = $histByModule[$mid] ?? [];
        }

        $certService = new CertificateService();
        $eligibility = $certService->evaluateEligibility($uid, $cid);

        $certStmt = $pdo->prepare('SELECT * FROM certificates WHERE user_id = :uid AND course_id = :cid LIMIT 1');
        $certStmt->execute([':uid' => $uid, ':cid' => $cid]);
        $certificate = $certStmt->fetch(PDO::FETCH_ASSOC) ?: null;

        Response::json([
            'success' => true,
            'course' => $course,
            'enrollment' => $enrollment,
            'modules' => $modules,
            'certificate_eligibility' => $eligibility,
            'certificate' => $certificate,
        ]);
    }

    public function completeLesson(Request $request): void
    {
        $lessonId = (int) ($request->params['lessonId'] ?? 0);
        $completed = (bool) $request->input('completed', true);
        $uid = (int) $request->user['id'];
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT l.id, m.course_id
             FROM lessons l
             JOIN modules m ON m.id = l.module_id
             WHERE l.id = :lid LIMIT 1'
        );
        $stmt->execute([':lid' => $lessonId]);
        $lesson = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$lesson) {
            Response::error('Lesson not found.', 404);
        }

        $cid = (int) $lesson['course_id'];

        $upsert = $pdo->prepare(
            'INSERT INTO lesson_progress (user_id, lesson_id, is_completed, completed_at)
             VALUES (:uid, :lid, :done, NOW())
             ON CONFLICT (user_id, lesson_id)
             DO UPDATE SET is_completed = EXCLUDED.is_completed, completed_at = NOW()'
        );
        $upsert->execute([
            ':uid' => $uid,
            ':lid' => $lessonId,
            ':done' => $completed ? 'true' : 'false',
        ]);

        // Recalculate course completion percentage
        $certService = new CertificateService();
        $elig = $certService->evaluateEligibility($uid, $cid);
        $progress = $elig['total_lessons'] > 0
            ? (int) round(($elig['completed_lessons'] / $elig['total_lessons']) * 100)
            : 0;

        $upd = $pdo->prepare(
            'UPDATE enrollments SET progress_percent = :pct, updated_at = NOW() WHERE user_id = :uid AND course_id = :cid'
        );
        $upd->execute([':pct' => $progress, ':uid' => $uid, ':cid' => $cid]);

        $certificate = null;
        if ($elig['eligible']) {
            try {
                $certificate = $certService->issueIfEligible($uid, $cid);
            } catch (\Throwable) {
                // ignore
            }
        }

        Response::json([
            'success' => true,
            'lesson_id' => $lessonId,
            'is_completed' => $completed,
            'progress_percent' => $progress,
            'certificate_eligibility' => $elig,
            'certificate' => $certificate,
        ]);
    }

    public function submitQuiz(Request $request): void
    {
        $moduleId = (int) ($request->params['moduleId'] ?? 0);
        $answers = $request->input('answers', []);
        $uid = (int) $request->user['id'];

        if (!is_array($answers)) {
            Response::error('Answers payload must be a map of question_id => option_index.', 422);
        }

        $pdo = Database::connection();
        $modStmt = $pdo->prepare('SELECT * FROM modules WHERE id = :mid LIMIT 1');
        $modStmt->execute([':mid' => $moduleId]);
        $module = $modStmt->fetch(PDO::FETCH_ASSOC);
        if (!$module) {
            Response::error('Module not found.', 404);
        }

        $qStmt = $pdo->prepare(
            'SELECT id, question_text, options, correct_option_index, explanation
             FROM quiz_questions WHERE module_id = :mid ORDER BY sort_order ASC, id ASC'
        );
        $qStmt->execute([':mid' => $moduleId]);
        $questions = $qStmt->fetchAll(PDO::FETCH_ASSOC);

        if (empty($questions)) {
            Response::error('This module does not have a quiz yet.', 400);
        }

        $correctCount = 0;
        $feedback = [];
        foreach ($questions as $q) {
            $qid = (string) $q['id'];
            $selected = array_key_exists($qid, $answers) ? (int) $answers[$qid] : -1;
            $expected = (int) $q['correct_option_index'];
            $isCorrect = $selected === $expected;
            if ($isCorrect) {
                $correctCount++;
            }
            $feedback[] = [
                'question_id' => (int) $q['id'],
                'selected_index' => $selected,
                'correct_index' => $expected,
                'is_correct' => $isCorrect,
                'explanation' => $q['explanation'],
            ];
        }

        $total = count($questions);
        $score = (int) round(($correctCount / $total) * 100);
        $passed = $score >= (int) $module['pass_score_percent'];

        $ins = $pdo->prepare(
            'INSERT INTO quiz_attempts (user_id, module_id, score_percent, correct_count, total_questions, passed, answers)
             VALUES (:uid, :mid, :score, :correct, :total, :passed, :ans)'
        );
        $ins->execute([
            ':uid' => $uid,
            ':mid' => $moduleId,
            ':score' => $score,
            ':correct' => $correctCount,
            ':total' => $total,
            ':passed' => $passed ? 'true' : 'false',
            ':ans' => json_encode($answers),
        ]);

        $cid = (int) $module['course_id'];
        $certService = new CertificateService();
        $elig = $certService->evaluateEligibility($uid, $cid);
        $certificate = null;

        if ($elig['eligible']) {
            try {
                $certificate = $certService->issueIfEligible($uid, $cid);
            } catch (\Throwable) {
                // ignore
            }
        }

        Response::json([
            'success' => true,
            'score_percent' => $score,
            'correct_count' => $correctCount,
            'total_questions' => $total,
            'pass_score_percent' => (int) $module['pass_score_percent'],
            'passed' => $passed,
            'feedback' => $feedback,
            'certificate_eligibility' => $elig,
            'certificate' => $certificate,
        ]);
    }

    public function claimCertificate(Request $request): void
    {
        $courseId = (int) ($request->params['courseId'] ?? 0);
        $uid = (int) $request->user['id'];

        try {
            $cert = (new CertificateService())->issueIfEligible($uid, $courseId);
            Response::json([
                'success' => true,
                'certificate' => $cert,
            ], 201);
        } catch (RuntimeException $e) {
            $code = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function submitProject(Request $request): void
    {
        $lessonId = (int) ($request->params['lessonId'] ?? 0);
        $uid = (int) $request->user['id'];
        $submissionUrl = trim((string) $request->input('submission_url', ''));
        $notes = trim((string) $request->input('notes', ''));
        $fileUrl = trim((string) $request->input('file_url', ''));

        if (!empty($_FILES['file'])) {
            try {
                $stored = UploadService::store($_FILES['file'], 'submissions');
                $fileUrl = $stored['file_url'];
            } catch (\Throwable $e) {
                Response::error($e->getMessage(), 422);
            }
        }

        if ($submissionUrl === '' && $fileUrl === '') {
            Response::error('Provide a GitHub/project URL or upload a project file.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "INSERT INTO project_submissions (user_id, lesson_id, submission_url, file_url, notes, status, submitted_at)
             VALUES (:uid, :lid, :url, :furl, :notes, 'submitted', NOW())
             ON CONFLICT (user_id, lesson_id)
             DO UPDATE SET submission_url = EXCLUDED.submission_url,
                           file_url = COALESCE(NULLIF(EXCLUDED.file_url, ''), project_submissions.file_url),
                           notes = EXCLUDED.notes,
                           status = 'submitted',
                           submitted_at = NOW()
             RETURNING *"
        );
        $stmt->execute([
            ':uid' => $uid,
            ':lid' => $lessonId,
            ':url' => $submissionUrl ?: null,
            ':furl' => $fileUrl ?: null,
            ':notes' => $notes ?: null,
        ]);

        Response::json([
            'success' => true,
            'message' => 'Project submitted for instructor review!',
            'submission' => $stmt->fetch(PDO::FETCH_ASSOC),
        ], 201);
    }

    public function listComments(Request $request): void
    {
        $lessonId = (int) ($request->params['lessonId'] ?? 0);
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT lc.id, lc.lesson_id, lc.parent_id, lc.body, lc.created_at,
                    u.full_name AS author_name, u.role AS author_role
             FROM lesson_comments lc
             JOIN users u ON u.id = lc.user_id
             WHERE lc.lesson_id = :lid
             ORDER BY lc.created_at ASC LIMIT 100'
        );
        $stmt->execute([':lid' => $lessonId]);

        Response::json([
            'success' => true,
            'comments' => $stmt->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    public function postComment(Request $request): void
    {
        $lessonId = (int) ($request->params['lessonId'] ?? 0);
        $uid = (int) $request->user['id'];
        $body = trim((string) $request->input('body', ''));
        $parentId = $request->input('parent_id');

        if (strlen($body) < 2) {
            Response::error('Please write a question or comment.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO lesson_comments (lesson_id, user_id, parent_id, body)
             VALUES (:lid, :uid, :pid, :body)
             RETURNING id, lesson_id, parent_id, body, created_at'
        );
        $stmt->execute([
            ':lid' => $lessonId,
            ':uid' => $uid,
            ':pid' => $parentId ? (int) $parentId : null,
            ':body' => $body,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        $row['author_name'] = $request->user['full_name'];
        $row['author_role'] = $request->user['role'];

        Response::json([
            'success' => true,
            'comment' => $row,
        ], 201);
    }
}
