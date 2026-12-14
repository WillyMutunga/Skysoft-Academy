<?php

declare(strict_types=1);

namespace SkySoft\Controllers;

use PDO;
use SkySoft\Config\Database;
use SkySoft\Core\Request;
use SkySoft\Core\Response;
use SkySoft\Services\JwtService;
use SkySoft\Services\MpesaService;

final class AuthController
{
    public function register(Request $request): void
    {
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

        Response::json([
            'success' => true,
            'token' => $jwt,
            'user' => $user,
        ], 201);
    }

    public function login(Request $request): void
    {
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
}
