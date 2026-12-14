<?php

declare(strict_types=1);

namespace SkySoft\Services;

use InvalidArgumentException;
use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Config\Env;

/**
 * Safaricom Daraja M-Pesa STK Push, OAuth Caching, Polling Query & Idempotent Callback Service.
 */
final class MpesaService
{
    private PDO $pdo;
    private string $env;
    private string $baseUrl;
    private string $consumerKey;
    private string $consumerSecret;
    private string $shortCode;
    private string $passkey;
    private string $callbackUrl;
    private int $tokenTtl;
    private bool $simulateLocal;

    public function __construct()
    {
        $this->pdo = Database::connection();
        $this->env = strtolower((string) Env::get('MPESA_ENV', 'sandbox'));
        $this->baseUrl = $this->env === 'production'
            ? 'https://api.safaricom.co.ke'
            : 'https://sandbox.safaricom.co.ke';
        $this->consumerKey = (string) Env::get('MPESA_CONSUMER_KEY', '');
        $this->consumerSecret = (string) Env::get('MPESA_CONSUMER_SECRET', '');
        $this->shortCode = (string) Env::get('MPESA_SHORTCODE', '174379');
        $this->passkey = (string) Env::get('MPESA_PASSKEY', '');
        $this->callbackUrl = (string) Env::get('MPESA_CALLBACK_URL', '');
        $this->tokenTtl = Env::getInt('MPESA_TOKEN_TTL_SECONDS', 3500);
        $this->simulateLocal = Env::getBool('MPESA_SIMULATE_LOCAL', false);
    }

    /**
     * Strictly normalize Kenyan phone numbers into 2547XXXXXXXX or 2541XXXXXXXX.
     */
    public function normalizePhoneNumber(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', trim($raw)) ?? '';

        if (str_starts_with($digits, '0') && strlen($digits) === 10) {
            $digits = '254' . substr($digits, 1);
        } elseif ((str_starts_with($digits, '7') || str_starts_with($digits, '1')) && strlen($digits) === 9) {
            $digits = '254' . $digits;
        } elseif (str_starts_with($digits, '00254') && strlen($digits) === 14) {
            $digits = substr($digits, 2);
        }

        if (!preg_match('/^254(7|1)\d{8}$/', $digits)) {
            throw new InvalidArgumentException(
                'Invalid Kenyan M-Pesa phone number. Use format 07XXXXXXXX, 01XXXXXXXX, or 2547XXXXXXXX.'
            );
        }

        return $digits;
    }

    /**
     * Retrieve Daraja OAuth Bearer token with PostgreSQL-backed 3,500-second TTL cache.
     */
    public function getAccessToken(): string
    {
        $stmt = $this->pdo->prepare(
            'SELECT access_token FROM mpesa_tokens WHERE environment = :env AND expires_at > NOW() LIMIT 1'
        );
        $stmt->execute([':env' => $this->env]);
        $cached = $stmt->fetchColumn();
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        if ($this->consumerKey === '' || $this->consumerSecret === '') {
            throw new RuntimeException('Safaricom Daraja credentials (MPESA_CONSUMER_KEY / SECRET) are not configured.');
        }

        $url = $this->baseUrl . '/oauth/v1/generate?grant_type=client_credentials';
        $credentials = base64_encode($this->consumerKey . ':' . $this->consumerSecret);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => [
                'Authorization: Basic ' . $credentials,
                'Accept: application/json',
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);

        $rawResponse = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($rawResponse === false || $httpCode >= 400) {
            throw new RuntimeException(
                'Failed to acquire Daraja OAuth token: ' . ($curlErr ?: "HTTP {$httpCode} - {$rawResponse}")
            );
        }

        $data = json_decode((string) $rawResponse, true);
        $accessToken = $data['access_token'] ?? null;
        if (!is_string($accessToken) || $accessToken === '') {
            throw new RuntimeException('Daraja OAuth response missing access_token.');
        }

        $ttl = max(60, min(3500, $this->tokenTtl));
        $upsert = $this->pdo->prepare(
            "INSERT INTO mpesa_tokens (environment, access_token, expires_at, updated_at)
             VALUES (:env, :token, NOW() + (:ttl || ' seconds')::interval, NOW())
             ON CONFLICT (environment)
             DO UPDATE SET access_token = EXCLUDED.access_token,
                           expires_at = EXCLUDED.expires_at,
                           updated_at = NOW()"
        );
        $upsert->execute([
            ':env' => $this->env,
            ':token' => $accessToken,
            ':ttl' => (string) $ttl,
        ]);

        return $accessToken;
    }

    /**
     * Trigger Safaricom Daraja Lipa Na M-Pesa Online STK Push (/mpesa/stkpush/v1/processrequest).
     *
     * @param array<string, mixed> $user
     * @param array<string, mixed> $course
     * @return array<string, mixed>
     */
    public function initiateStkPush(array $user, array $course, string $rawPhone, string $studyMode): array
    {
        $phone = $this->normalizePhoneNumber($rawPhone);
        $amount = (int) $course['fee_kes'];
        $prefix = (string) Env::get('MPESA_ACCOUNT_PREFIX', 'SKYSOFT');
        $accountRef = strtoupper(substr($prefix . '-' . preg_replace('/[^A-Za-z0-9]/', '', (string) $course['code']), 0, 20));
        $timestamp = date('YmdHis');
        $password = base64_encode($this->shortCode . $this->passkey . $timestamp);

        if ($this->simulateLocal) {
            $merchantReqId = 'SIM-' . date('YmdHis') . '-' . random_int(1000, 9999);
            $checkoutReqId = 'ws_CO_SIM_' . date('YmdHis') . '_' . bin2hex(random_bytes(4));
            $customerMsg = 'Simulated STK Push sent to ' . $phone . '. Confirming automatically in sandbox simulation.';
            $tx = $this->recordPendingTransaction(
                (int) $user['id'],
                (int) $course['id'],
                $phone,
                $amount,
                $studyMode,
                $merchantReqId,
                $checkoutReqId,
                $accountRef,
                $customerMsg
            );
            return [
                'transaction' => $tx,
                'checkout_request_id' => $checkoutReqId,
                'merchant_request_id' => $merchantReqId,
                'customer_message' => $customerMsg,
                'paybill_fallback' => $this->paybillInstructions($accountRef, $amount),
                'simulated' => true,
            ];
        }

        $token = $this->getAccessToken();
        $payload = [
            'BusinessShortCode' => $this->shortCode,
            'Password' => $password,
            'Timestamp' => $timestamp,
            'TransactionType' => 'CustomerPayBillOnline',
            'Amount' => $amount,
            'PartyA' => $phone,
            'PartyB' => $this->shortCode,
            'PhoneNumber' => $phone,
            'CallBackURL' => $this->callbackUrl,
            'AccountReference' => $accountRef,
            'TransactionDesc' => substr('SkySoft Academy ' . (string) $course['code'], 0, 40),
        ];

        $response = $this->darajaPost('/mpesa/stkpush/v1/processrequest', $token, $payload);

        if (($response['ResponseCode'] ?? '') !== '0') {
            $errMsg = $response['errorMessage'] ?? $response['ResponseDescription'] ?? 'STK Push request was rejected by Safaricom.';
            throw new RuntimeException((string) $errMsg, 502);
        }

        $merchantReqId = (string) ($response['MerchantRequestID'] ?? '');
        $checkoutReqId = (string) ($response['CheckoutRequestID'] ?? '');
        $customerMsg = (string) ($response['CustomerMessage'] ?? 'Success. Request accepted for processing.');

        $tx = $this->recordPendingTransaction(
            (int) $user['id'],
            (int) $course['id'],
            $phone,
            $amount,
            $studyMode,
            $merchantReqId,
            $checkoutReqId,
            $accountRef,
            $customerMsg
        );

        return [
            'transaction' => $tx,
            'checkout_request_id' => $checkoutReqId,
            'merchant_request_id' => $merchantReqId,
            'customer_message' => $customerMsg,
            'paybill_fallback' => $this->paybillInstructions($accountRef, $amount),
            'simulated' => false,
        ];
    }

    /**
     * Query payment status — checks PostgreSQL first; if still pending, queries Daraja /mpesa/stkpushquery/v1/query.
     *
     * @return array<string, mixed>
     */
    public function queryStkPushStatus(string $checkoutRequestId, int $requestingUserId, string $userRole): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT t.*, c.slug AS course_slug, c.title AS course_title, c.code AS course_code
             FROM mpesa_transactions t
             JOIN courses c ON c.id = t.course_id
             WHERE t.checkout_request_id = :cid
             LIMIT 1'
        );
        $stmt->execute([':cid' => $checkoutRequestId]);
        $tx = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$tx) {
            throw new RuntimeException('Transaction not found.', 404);
        }

        if ((int) $tx['user_id'] !== $requestingUserId && $userRole !== 'admin') {
            throw new RuntimeException('Unauthorized transaction status lookup.', 403);
        }

        if ($tx['status'] !== 'pending') {
            return $this->formatStatusResponse($tx);
        }

        // Local sandbox simulation mode: confirm after 6 seconds for smooth local testing
        if ($this->simulateLocal && str_starts_with($checkoutRequestId, 'ws_CO_SIM_')) {
            $createdAt = strtotime((string) $tx['created_at']);
            if ($createdAt !== false && (time() - $createdAt) >= 6) {
                $fakeReceipt = 'SSA' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 7));
                $this->completeTransactionAndEnroll(
                    (int) $tx['id'],
                    $fakeReceipt,
                    0,
                    'The service request is processed successfully (Simulated).',
                    date('YmdHis'),
                    ['simulated' => true, 'CheckoutRequestID' => $checkoutRequestId]
                );
                $stmt->execute([':cid' => $checkoutRequestId]);
                $tx = $stmt->fetch(PDO::FETCH_ASSOC);
            }
            return $this->formatStatusResponse($tx);
        }

        // Query live/sandbox Safaricom Daraja /mpesa/stkpushquery/v1/query
        try {
            $token = $this->getAccessToken();
            $timestamp = date('YmdHis');
            $password = base64_encode($this->shortCode . $this->passkey . $timestamp);

            $queryResp = $this->darajaPost('/mpesa/stkpushquery/v1/query', $token, [
                'BusinessShortCode' => $this->shortCode,
                'Password' => $password,
                'Timestamp' => $timestamp,
                'CheckoutRequestID' => $checkoutRequestId,
            ]);

            if (isset($queryResp['ResultCode'])) {
                $resultCode = (int) $queryResp['ResultCode'];
                $resultDesc = (string) ($queryResp['ResultDesc'] ?? 'Query processed.');

                if ($resultCode === 0) {
                    // Payment succeeded; callback may still carry receipt number, or synthesize fallback ref until callback arrives
                    $receipt = $tx['mpesa_receipt_number'] ?: ('STK-' . strtoupper(substr(md5($checkoutRequestId), 0, 8)));
                    $this->completeTransactionAndEnroll(
                        (int) $tx['id'],
                        $receipt,
                        0,
                        $resultDesc,
                        date('YmdHis'),
                        $queryResp
                    );
                } elseif (in_array($resultCode, [1032, 1037, 1, 2001], true)) {
                    $mappedStatus = match ($resultCode) {
                        1032 => 'cancelled',
                        1037 => 'timeout',
                        default => 'failed',
                    };
                    $upd = $this->pdo->prepare(
                        'UPDATE mpesa_transactions
                         SET status = :status, result_code = :rc, result_desc = :rd, raw_callback_payload = :raw
                         WHERE id = :id AND status = \'pending\''
                    );
                    $upd->execute([
                        ':status' => $mappedStatus,
                        ':rc' => $resultCode,
                        ':rd' => $resultDesc,
                        ':raw' => json_encode($queryResp),
                        ':id' => (int) $tx['id'],
                    ]);
                }

                $stmt->execute([':cid' => $checkoutRequestId]);
                $tx = $stmt->fetch(PDO::FETCH_ASSOC);
            }
        } catch (\Throwable) {
            // Keep pending status if Daraja query temporarily returns 500.001.1001 ("transaction is being processed")
        }

        return $this->formatStatusResponse($tx);
    }

    /**
     * Idempotent Daraja STK Callback Handler.
     * Enforces unique mpesa_receipt_number and activates student enrollment inside a DB transaction.
     *
     * @param array<string, mixed> $payload
     */
    public function handleCallback(array $payload): void
    {
        $callback = $payload['Body']['stkCallback'] ?? null;
        if (!is_array($callback)) {
            return;
        }

        $checkoutRequestId = (string) ($callback['CheckoutRequestID'] ?? '');
        $resultCode = isset($callback['ResultCode']) ? (int) $callback['ResultCode'] : -1;
        $resultDesc = (string) ($callback['ResultDesc'] ?? '');

        if ($checkoutRequestId === '') {
            return;
        }

        $stmt = $this->pdo->prepare(
            'SELECT * FROM mpesa_transactions WHERE checkout_request_id = :cid LIMIT 1'
        );
        $stmt->execute([':cid' => $checkoutRequestId]);
        $tx = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$tx) {
            return;
        }

        // Parse CallbackMetadata.Item key-value array
        $meta = [];
        $items = $callback['CallbackMetadata']['Item'] ?? [];
        if (is_array($items)) {
            foreach ($items as $item) {
                if (isset($item['Name']) && array_key_exists('Value', $item)) {
                    $meta[(string) $item['Name']] = $item['Value'];
                }
            }
        }

        if ($resultCode === 0) {
            $receipt = isset($meta['MpesaReceiptNumber']) ? strtoupper(trim((string) $meta['MpesaReceiptNumber'])) : null;
            $txDate = isset($meta['TransactionDate']) ? (string) $meta['TransactionDate'] : date('YmdHis');

            // Idempotency check: if receipt already exists on another or same completed transaction, exit cleanly
            if ($receipt !== null && $receipt !== '') {
                $dupCheck = $this->pdo->prepare(
                    'SELECT id FROM mpesa_transactions WHERE mpesa_receipt_number = :receipt LIMIT 1'
                );
                $dupCheck->execute([':receipt' => $receipt]);
                $existingId = $dupCheck->fetchColumn();
                if ($existingId !== false && (int) $existingId !== (int) $tx['id']) {
                    return;
                }
            }

            // If transaction was already completed with a real M-Pesa receipt, do nothing (idempotent)
            if ($tx['status'] === 'completed' && !empty($tx['mpesa_receipt_number']) && !str_starts_with((string) $tx['mpesa_receipt_number'], 'STK-')) {
                return;
            }

            $this->completeTransactionAndEnroll(
                (int) $tx['id'],
                $receipt,
                0,
                $resultDesc ?: 'The service request is processed successfully.',
                $txDate,
                $payload
            );
            return;
        }

        // Non-zero result code (cancelled / timeout / insufficient funds)
        if ($tx['status'] === 'completed') {
            return;
        }

        $status = match ($resultCode) {
            1032 => 'cancelled',
            1037 => 'timeout',
            default => 'failed',
        };

        $upd = $this->pdo->prepare(
            'UPDATE mpesa_transactions
             SET status = :status, result_code = :rc, result_desc = :rd, raw_callback_payload = :raw
             WHERE id = :id'
        );
        $upd->execute([
            ':status' => $status,
            ':rc' => $resultCode,
            ':rd' => $resultDesc,
            ':raw' => json_encode($payload),
            ':id' => (int) $tx['id'],
        ]);
    }

    /**
     * Manual Paybill fallback submission when STK Push times out.
     *
     * @param array<string, mixed> $user
     * @param array<string, mixed> $course
     * @return array<string, mixed>
     */
    public function submitManualPaybill(
        array $user,
        array $course,
        string $rawPhone,
        string $receiptCode,
        string $studyMode
    ): array {
        $phone = $this->normalizePhoneNumber($rawPhone);
        $cleanReceipt = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', trim($receiptCode)) ?? '');
        if (strlen($cleanReceipt) < 8 || strlen($cleanReceipt) > 20) {
            throw new InvalidArgumentException('Please enter a valid M-Pesa transaction code (e.g., TLQ8K9P2M1).');
        }

        // Enforce unique mpesa_receipt_number
        $exists = $this->pdo->prepare(
            'SELECT id FROM mpesa_transactions WHERE mpesa_receipt_number = :receipt LIMIT 1'
        );
        $exists->execute([':receipt' => $cleanReceipt]);
        if ($exists->fetchColumn() !== false) {
            throw new InvalidArgumentException('This M-Pesa receipt number has already been submitted or used.');
        }

        $prefix = (string) Env::get('MPESA_ACCOUNT_PREFIX', 'SKYSOFT');
        $accountRef = strtoupper(substr($prefix . '-' . preg_replace('/[^A-Za-z0-9]/', '', (string) $course['code']), 0, 20));
        $checkoutRef = 'MANUAL_PB_' . date('YmdHis') . '_' . random_int(100, 999);

        $stmt = $this->pdo->prepare(
            "INSERT INTO mpesa_transactions (
                user_id, course_id, phone_number, amount_kes, study_mode,
                payment_method, checkout_request_id, mpesa_receipt_number,
                account_reference, result_desc, status
             ) VALUES (
                :uid, :cid, :phone, :amount, :mode,
                'manual_paybill', :checkout_id, :receipt,
                :acc_ref, 'Manual Paybill code submitted. Pending registrar verification.', 'pending_verification'
             ) RETURNING *"
        );
        $stmt->execute([
            ':uid' => (int) $user['id'],
            ':cid' => (int) $course['id'],
            ':phone' => $phone,
            ':amount' => (int) $course['fee_kes'],
            ':mode' => $studyMode,
            ':checkout_id' => $checkoutRef,
            ':receipt' => $cleanReceipt,
            ':acc_ref' => $accountRef,
        ]);

        return $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
    }

    /**
     * Admin manual confirmation of a pending manual Paybill submission.
     */
    public function confirmManualPayment(int $transactionId): array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM mpesa_transactions WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $transactionId]);
        $tx = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$tx) {
            throw new RuntimeException('Transaction not found.', 404);
        }

        if ($tx['status'] === 'completed') {
            return $tx;
        }

        $this->completeTransactionAndEnroll(
            $transactionId,
            $tx['mpesa_receipt_number'],
            0,
            'Manual Paybill verified and confirmed by SkySoft Academy Finance.',
            date('YmdHis'),
            ['verified_by_admin' => true]
        );

        $stmt->execute([':id' => $transactionId]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: $tx;
    }

    /**
     * Atomically mark M-Pesa transaction completed and activate/upsert student enrollment.
     *
     * @param array<string, mixed> $rawPayload
     */
    private function completeTransactionAndEnroll(
        int $transactionId,
        ?string $receiptNumber,
        int $resultCode,
        string $resultDesc,
        ?string $txDate,
        array $rawPayload
    ): void {
        $this->pdo->beginTransaction();
        try {
            $lock = $this->pdo->prepare('SELECT * FROM mpesa_transactions WHERE id = :id FOR UPDATE');
            $lock->execute([':id' => $transactionId]);
            $tx = $lock->fetch(PDO::FETCH_ASSOC);
            if (!$tx) {
                $this->pdo->rollBack();
                return;
            }

            $accessSource = $tx['payment_method'] === 'manual_paybill' ? 'manual_paybill' : 'mpesa';

            // Upsert active enrollment for this student & course
            $enrollStmt = $this->pdo->prepare(
                "INSERT INTO enrollments (user_id, course_id, study_mode, status, access_source)
                 VALUES (:uid, :cid, :mode, 'active', :source)
                 ON CONFLICT (user_id, course_id)
                 DO UPDATE SET status = CASE
                     WHEN enrollments.status = 'completed' THEN 'completed'
                     ELSE 'active'
                 END,
                 study_mode = EXCLUDED.study_mode,
                 access_source = EXCLUDED.access_source,
                 updated_at = NOW()
                 RETURNING id"
            );
            $enrollStmt->execute([
                ':uid' => (int) $tx['user_id'],
                ':cid' => (int) $tx['course_id'],
                ':mode' => (string) $tx['study_mode'],
                ':source' => $accessSource,
            ]);
            $enrollmentId = (int) $enrollStmt->fetchColumn();

            $upd = $this->pdo->prepare(
                "UPDATE mpesa_transactions
                 SET status = 'completed',
                     enrollment_id = :eid,
                     mpesa_receipt_number = COALESCE(:receipt, mpesa_receipt_number),
                     result_code = :rc,
                     result_desc = :rd,
                     transaction_date = COALESCE(:txdate, transaction_date),
                     raw_callback_payload = :raw,
                     updated_at = NOW()
                 WHERE id = :id"
            );
            $upd->execute([
                ':eid' => $enrollmentId,
                ':receipt' => $receiptNumber,
                ':rc' => $resultCode,
                ':rd' => $resultDesc,
                ':txdate' => $txDate,
                ':raw' => json_encode($rawPayload),
                ':id' => $transactionId,
            ]);

            $this->pdo->commit();

            // Non-blocking payment confirmation email & SMS
            try {
                $infoStmt = $this->pdo->prepare(
                    'SELECT u.full_name, u.email, u.phone, c.title AS course_title, c.code AS course_code
                     FROM users u JOIN courses c ON c.id = :cid WHERE u.id = :uid LIMIT 1'
                );
                $infoStmt->execute([':uid' => (int) $tx['user_id'], ':cid' => (int) $tx['course_id']]);
                $info = $infoStmt->fetch(PDO::FETCH_ASSOC);
                if ($info) {
                    $amt = number_format((int) $tx['amount_kes']);
                    $rcpt = $receiptNumber ?: 'CONFIRMED';
                    NotificationService::sendEmail(
                        (string) $info['email'],
                        "M-Pesa Receipt {$rcpt} — Enrollment Confirmed",
                        'Tuition Payment Confirmed & Classroom Unlocked',
                        "<p>Dear <strong>{$info['full_name']}</strong>,</p>
                         <p>Your M-Pesa payment of <strong>KES {$amt}</strong> (Receipt: <code>{$rcpt}</code>) for <strong>{$info['course_title']} ({$info['course_code']})</strong> has been confirmed.</p>
                         <p>Your enrollment is now active in the SkySoft Academy Student Portal.</p>"
                    );
                    NotificationService::sendSms(
                        (string) ($tx['phone_number'] ?: ($info['phone'] ?? '')),
                        "SkySoft Academy: M-Pesa payment KES {$amt} (Ref {$rcpt}) confirmed for {$info['course_title']}. Sign in to start learning!"
                    );
                }
            } catch (\Throwable) {
                // ignore notification errors
            }
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function recordPendingTransaction(
        int $userId,
        int $courseId,
        string $phone,
        int $amount,
        string $studyMode,
        string $merchantReqId,
        string $checkoutReqId,
        string $accountRef,
        string $desc
    ): array {
        $stmt = $this->pdo->prepare(
            "INSERT INTO mpesa_transactions (
                user_id, course_id, phone_number, amount_kes, study_mode,
                payment_method, merchant_request_id, checkout_request_id,
                account_reference, result_desc, status
             ) VALUES (
                :uid, :cid, :phone, :amount, :mode,
                'stk_push', :mrid, :crid,
                :accref, :desc, 'pending'
             ) RETURNING *"
        );
        $stmt->execute([
            ':uid' => $userId,
            ':cid' => $courseId,
            ':phone' => $phone,
            ':amount' => $amount,
            ':mode' => $studyMode,
            ':mrid' => $merchantReqId,
            ':crid' => $checkoutReqId,
            ':accref' => $accountRef,
            ':desc' => $desc,
        ]);

        return $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
    }

    /**
     * @param array<string, mixed> $payload
     * @return array<string, mixed>
     */
    private function darajaPost(string $endpoint, string $token, array $payload): array
    {
        $ch = curl_init($this->baseUrl . $endpoint);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $token,
                'Content-Type: application/json',
                'Accept: application/json',
            ],
            CURLOPT_POSTFIELDS => json_encode($payload),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);

        $raw = curl_exec($ch);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false) {
            throw new RuntimeException('Daraja API network error: ' . $curlErr, 502);
        }

        $decoded = json_decode((string) $raw, true);
        if (!is_array($decoded)) {
            throw new RuntimeException('Invalid JSON returned by Safaricom Daraja.', 502);
        }

        return $decoded;
    }

    /**
     * @return array<string, mixed>
     */
    private function paybillInstructions(string $accountRef, int $amount): array
    {
        return [
            'paybill_number' => (string) Env::get('MPESA_PAYBILL_DISPLAY', '522533'),
            'account_number' => $accountRef,
            'amount_kes' => $amount,
        ];
    }

    /**
     * @param array<string, mixed> $tx
     * @return array<string, mixed>
     */
    private function formatStatusResponse(array $tx): array
    {
        return [
            'id' => (int) $tx['id'],
            'checkout_request_id' => $tx['checkout_request_id'],
            'status' => $tx['status'],
            'mpesa_receipt_number' => $tx['mpesa_receipt_number'],
            'amount_kes' => (int) $tx['amount_kes'],
            'phone_number' => $tx['phone_number'],
            'result_code' => $tx['result_code'] !== null ? (int) $tx['result_code'] : null,
            'result_desc' => $tx['result_desc'],
            'course_slug' => $tx['course_slug'] ?? null,
            'course_title' => $tx['course_title'] ?? null,
            'paybill_fallback' => $this->paybillInstructions((string) $tx['account_reference'], (int) $tx['amount_kes']),
        ];
    }
}
