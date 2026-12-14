<?php

declare(strict_types=1);

namespace SkySoft\Core;

use PDO;
use RuntimeException;
use SkySoft\Config\Database;
use SkySoft\Services\JwtService;

/**
 * JWT Authentication & Role-Based Access Control (RBAC) middleware.
 */
final class AuthMiddleware
{
    /**
     * @param list<string> $allowedRoles Empty array permits any authenticated role.
     */
    public static function authenticate(Request $request, array $allowedRoles = []): void
    {
        $token = $request->bearerToken();
        if (!$token) {
            Response::error('Authentication required. Please sign in to continue.', 401);
        }

        try {
            $jwt = new JwtService();
            $claims = $jwt->decode($token);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 401);
        }

        $userId = (int) ($claims['sub'] ?? 0);
        if ($userId <= 0) {
            Response::error('Invalid token subject.', 401);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user || !$user['is_active']) {
            Response::error('Account is inactive or not found.', 401);
        }

        if (!empty($allowedRoles) && !in_array($user['role'], $allowedRoles, true)) {
            Response::error('Insufficient permissions for this resource.', 403);
        }

        $request->user = $user;
    }

    public static function attachOptionalUser(Request $request): void
    {
        $token = $request->bearerToken();
        if (!$token) {
            return;
        }
        try {
            $jwt = new JwtService();
            $claims = $jwt->decode($token);
            $userId = (int) ($claims['sub'] ?? 0);
            if ($userId <= 0) {
                return;
            }
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = :id AND is_active = TRUE LIMIT 1'
            );
            $stmt->execute([':id' => $userId]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($user) {
                $request->user = $user;
            }
        } catch (\Throwable) {
            // Optional auth silently ignores invalid/expired tokens on public routes
        }
    }
}
