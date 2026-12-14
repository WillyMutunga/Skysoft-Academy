<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use InvalidArgumentException;
use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\MpesaService;
use SkySoft\Services\RateLimitService;

final class PaymentController
{
    public function initiateStkPush(Request $request): void
    {
        RateLimitService::enforce('mpesa:stk:' . $request->user['id'] . ':' . $request->ip(), 10, 300);

        $courseId = (int) $request->input('course_id', 0);
        $phone = (string) $request->input('phone', '');
        $studyMode = trim((string) $request->input('study_mode', 'Evening (Online)'));

        if ($courseId <= 0) {
            Response::error('A valid course_id is required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM courses WHERE id = :id AND is_published = TRUE LIMIT 1');
        $stmt->execute([':id' => $courseId]);
        $course = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$course) {
            Response::error('Selected course was not found or is currently closed.', 404);
        }

        // Check if already actively enrolled
        $enrCheck = $pdo->prepare(
            "SELECT id, status FROM enrollments WHERE user_id = :uid AND course_id = :cid AND status IN ('active', 'completed') LIMIT 1"
        );
        $enrCheck->execute([
            ':uid' => (int) $request->user['id'],
            ':cid' => $courseId,
        ]);
        if ($enrCheck->fetch(PDO::FETCH_ASSOC)) {
            Response::error('You are already enrolled in this course. Access it from your Student Dashboard.', 409);
        }

        try {
            $service = new MpesaService();
            $result = $service->initiateStkPush($request->user, $course, $phone, $studyMode);
            Response::json([
                'success' => true,
                'data' => $result,
            ], 201);
        } catch (InvalidArgumentException $e) {
            Response::error($e->getMessage(), 422);
        } catch (RuntimeException $e) {
            $code = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 502;
            Response::error($e->getMessage(), $code);
        }
    }

    public function queryStatus(Request $request): void
    {
        $checkoutRequestId = (string) ($request->params['checkoutRequestId'] ?? '');
        if ($checkoutRequestId === '') {
            Response::error('checkoutRequestId is required.', 422);
        }

        try {
            $service = new MpesaService();
            $status = $service->queryStkPushStatus(
                $checkoutRequestId,
                (int) $request->user['id'],
                (string) $request->user['role']
            );
            Response::json([
                'success' => true,
                'transaction' => $status,
            ]);
        } catch (RuntimeException $e) {
            $code = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 500;
            Response::error($e->getMessage(), $code);
        }
    }

    /**
     * Public Safaricom Daraja STK Push Callback Webhook.
     * Always idempotent and always responds with {"ResultCode": 0, "ResultDesc": "Accepted"}.
     */
    public function callback(Request $request): void
    {
        try {
            $service = new MpesaService();
            $service->handleCallback($request->body);
        } catch (\Throwable $e) {
            error_log('[SkySoft M-Pesa Callback Error] ' . $e->getMessage());
        }

        Response::json([
            'ResultCode' => 0,
            'ResultDesc' => 'Accepted',
        ], 200);
    }

    public function submitManualPaybill(Request $request): void
    {
        $courseId = (int) $request->input('course_id', 0);
        $phone = (string) $request->input('phone', '');
        $receiptCode = (string) $request->input('mpesa_receipt_number', '');
        $studyMode = trim((string) $request->input('study_mode', 'Evening (Online)'));

        if ($courseId <= 0) {
            Response::error('A valid course_id is required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM courses WHERE id = :id AND is_published = TRUE LIMIT 1');
        $stmt->execute([':id' => $courseId]);
        $course = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$course) {
            Response::error('Course not found.', 404);
        }

        try {
            $service = new MpesaService();
            $tx = $service->submitManualPaybill($request->user, $course, $phone, $receiptCode, $studyMode);
            Response::json([
                'success' => true,
                'message' => 'Manual Paybill code submitted! Finance will verify and activate your course shortly.',
                'transaction' => $tx,
            ], 201);
        } catch (InvalidArgumentException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public function myReceipts(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT
                t.id, t.phone_number, t.amount_kes, t.study_mode, t.payment_method,
                t.checkout_request_id, t.mpesa_receipt_number, t.account_reference,
                t.status, t.result_desc, t.transaction_date, t.created_at,
                c.title AS course_title, c.code AS course_code, c.slug AS course_slug
             FROM mpesa_transactions t
             JOIN courses c ON c.id = t.course_id
             WHERE t.user_id = :uid
             ORDER BY t.created_at DESC'
        );
        $stmt->execute([':uid' => (int) $request->user['id']]);
        $receipts = $stmt->fetchAll(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'receipts' => $receipts,
        ]);
    }
}
