<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use SkySoft\Config\Database;
use SkySoft\Config\Env;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\AuditLogService;
use SkySoft\Services\JwtService;
use SkySoft\Services\MpesaService;
use SkySoft\Services\NotificationService;
use SkySoft\Services\RateLimitService;

final class AuthController
{
    public function register(Request $request): void
    {
        RateLimitService::enforce('auth:register:' . $request->ip(), 10, 600);

        $fullName = trim((string) $request->input('full_name', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $rawPhone = trim((string) $request->input('phone', ''));
        $password = (string) $request->input('password', '');

        if (strlen($fullName) < 2) {
            Response::error('Full name must be at least 2 characters.', 422);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please provide a valid email address.', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        $phone = null;
        if ($rawPhone !== '') {
            try {
                $phone = (new MpesaService())->normalizePhoneNumber($rawPhone);
            } catch (\InvalidArgumentException $e) {
                Response::error($e->getMessage(), 422);
            }
        }

        $pdo = Database::connection();
        $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:email) LIMIT 1');
        $dup->execute([':email' => $email]);
        if ($dup->fetchColumn() !== false) {
            Response::error('An account with this email already exists.', 409);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare(
            "INSERT INTO users (full_name, email, phone, password_hash, role)
             VALUES (:name, :email, :phone, :hash, 'student')
             RETURNING id, full_name, email, phone, role, created_at"
        );
        $stmt->execute([
            ':name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
            ':hash' => $hash,
        ]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        $jwt = (new JwtService())->encode([
            'sub' => (int) $user['id'],
            'email' => $user['email'],
            'role' => $user['role'],
        ]);

        NotificationService::sendEmail(
            $email,
            'Welcome to SkySoft Academy — School of Technology & Innovation',
            "Welcome aboard, {$fullName}!",
            '<p>Your SkySoft Academy student account has been created. Browse our 4–8 week practical short courses and enroll instantly via Safaricom M-Pesa STK Push.</p>'
        );
        AuditLogService::record((int) $user['id'], 'user.register', 'user', $user['id'], ['email' => $email], $request->ip());

        Response::json([
            'success' => true,
            'token' => $jwt,
            'user' => $user,
        ], 201);
    }

    public function login(Request $request): void
    {
        RateLimitService::enforce('auth:login:' . $request->ip(), 20, 300);

        $email = strtolower(trim((string) $request->input('email', '')));
        $password = (string) $request->input('password', '');

        if ($email === '' || $password === '') {
            Response::error('Email and password are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, full_name, email, phone, password_hash, role, is_active, created_at
             FROM users
             WHERE LOWER(email) = LOWER(:email)
             LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            Response::error('Invalid email or password.', 401);
        }

        if (!$user['is_active']) {
            Response::error('Your account has been deactivated. Contact SkySoft Academy Admissions.', 403);
        }

        unset($user['password_hash']);

        $jwt = (new JwtService())->encode([
            'sub' => (int) $user['id'],
            'email' => $user['email'],
            'role' => $user['role'],
        ]);

        Response::json([
            'success' => true,
            'token' => $jwt,
            'user' => $user,
        ]);
    }

    public function me(Request $request): void
    {
        Response::json([
            'success' => true,
            'user' => $request->user,
        ]);
    }

    public function updateProfile(Request $request): void
    {
        $uid = (int) $request->user['id'];
        $fullName = trim((string) $request->input('full_name', $request->user['full_name']));
        $rawPhone = trim((string) $request->input('phone', (string) ($request->user['phone'] ?? '')));

        if (strlen($fullName) < 2) {
            Response::error('Full name must be at least 2 characters.', 422);
        }

        $phone = null;
        if ($rawPhone !== '') {
            try {
                $phone = (new MpesaService())->normalizePhoneNumber($rawPhone);
            } catch (\InvalidArgumentException $e) {
                Response::error($e->getMessage(), 422);
            }
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE users SET full_name = :name, phone = :phone, updated_at = NOW()
             WHERE id = :id
             RETURNING id, full_name, email, phone, role, is_active, created_at'
        );
        $stmt->execute([':name' => $fullName, ':phone' => $phone, ':id' => $uid]);
        $updated = $stmt->fetch(PDO::FETCH_ASSOC);

        Response::json([
            'success' => true,
            'message' => 'Profile updated successfully.',
            'user' => $updated,
        ]);
    }

    public function changePassword(Request $request): void
    {
        $uid = (int) $request->user['id'];
        $current = (string) $request->input('current_password', '');
        $next = (string) $request->input('new_password', '');

        if ($current === '' || strlen($next) < 8) {
            Response::error('Current password and a new password (min 8 chars) are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $uid]);
        $hash = (string) $stmt->fetchColumn();

        if (!password_verify($current, $hash)) {
            Response::error('Current password is incorrect.', 401);
        }

        $upd = $pdo->prepare('UPDATE users SET password_hash = :hash, updated_at = NOW() WHERE id = :id');
        $upd->execute([':hash' => password_hash($next, PASSWORD_BCRYPT), ':id' => $uid]);

        AuditLogService::record($uid, 'user.change_password', 'user', $uid, [], $request->ip());

        Response::json([
            'success' => true,
            'message' => 'Password updated successfully.',
        ]);
    }

    public function forgotPassword(Request $request): void
    {
        RateLimitService::enforce('auth:forgot:' . $request->ip(), 6, 600);

        $email = strtolower(trim((string) $request->input('email', '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, full_name, email FROM users WHERE LOWER(email) = LOWER(:email) LIMIT 1');
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($user) {
            $rawToken = bin2hex(random_bytes(24));
            $tokenHash = hash('sha256', $rawToken);
            $ins = $pdo->prepare(
                "INSERT INTO password_resets (user_id, token_hash, expires_at)
                 VALUES (:uid, :hash, NOW() + INTERVAL '60 minutes')"
            );
            $ins->execute([':uid' => (int) $user['id'], ':hash' => $tokenHash]);

            $appUrl = rtrim((string) Env::get('FRONTEND_URL', 'https://skysoftacademy.skysoftsystems.co.ke'), '/');
            $resetLink = "{$appUrl}/reset-password?token={$rawToken}";

            NotificationService::sendEmail(
                (string) $user['email'],
                'Reset Your SkySoft Academy Password',
                'Password Reset Request',
                "<p>Hello <strong>{$user['full_name']}</strong>,</p>
                 <p>Click the link below to reset your password (expires in 60 minutes):</p>
                 <p><a href=\"{$resetLink}\">{$resetLink}</a></p>
                 <p>If you did not request this, you can safely ignore this email.</p>"
            );
            AuditLogService::record((int) $user['id'], 'user.forgot_password', 'user', $user['id'], [], $request->ip());
        }

        // Always return generic success to prevent email enumeration
        Response::json([
            'success' => true,
            'message' => 'If an account matches that email, a password reset link has been sent (valid for 60 minutes).',
        ]);
    }

    public function resetPassword(Request $request): void
    {
        RateLimitService::enforce('auth:reset:' . $request->ip(), 10, 600);

        $token = trim((string) $request->input('token', ''));
        $newPassword = (string) $request->input('password', '');

        if ($token === '' || strlen($newPassword) < 8) {
            Response::error('A valid reset token and a new password (min 8 chars) are required.', 422);
        }

        $tokenHash = hash('sha256', $token);
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT id, user_id FROM password_resets
             WHERE token_hash = :hash AND used_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute([':hash' => $tokenHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            Response::error('This password reset link is invalid or has expired.', 400);
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET password_hash = :hash, updated_at = NOW() WHERE id = :uid')
                ->execute([':hash' => password_hash($newPassword, PASSWORD_BCRYPT), ':uid' => (int) $row['user_id']]);
            $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = :id')
                ->execute([':id' => (int) $row['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        AuditLogService::record((int) $row['user_id'], 'user.reset_password', 'user', $row['user_id'], [], $request->ip());

        Response::json([
            'success' => true,
            'message' => 'Password has been reset successfully. You can now sign in.',
        ]);
    }
}
