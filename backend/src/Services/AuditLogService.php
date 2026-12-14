<?php

declare(strict_types=1);

namespace SkySoft\Services;

use SkySoft\Config\Database;

/**
 * Structured Admin & Security Audit Trail Logger.
 */
final class AuditLogService
{
    /**
     * @param array<string, mixed> $details
     */
    public static function record(
        ?int $userId,
        string $action,
        string $entityType,
        string|int|null $entityId = null,
        array $details = [],
        ?string $ip = null
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
                 VALUES (:uid, :act, :etype, :eid, :det, :ip)'
            );
            $stmt->execute([
                ':uid' => $userId,
                ':act' => substr($action, 0, 100),
                ':etype' => substr($entityType, 0, 60),
                ':eid' => $entityId !== null ? (string) $entityId : null,
                ':det' => json_encode($details),
                ':ip' => $ip ?: ($_SERVER['REMOTE_ADDR'] ?? null),
            ]);
        } catch (\Throwable) {
            // Never disrupt core API actions if audit logging fails transiently
        }
    }
}
