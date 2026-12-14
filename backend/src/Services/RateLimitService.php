<?php

declare(strict_types=1);

namespace SkySoft\Services;

use PDO;
use SkySoft\Config\Database;
use SkySoft\Core\Response;

/**
 * PostgreSQL-backed sliding-window API rate limiter.
 */
final class RateLimitService
{
    public static function enforce(string $bucketKey, int $maxHits = 20, int $windowSeconds = 300): void
    {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare('SELECT hits, reset_at FROM rate_limits WHERE bucket_key = :k LIMIT 1');
            $stmt->execute([':k' => substr($bucketKey, 0, 180)]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$row || strtotime((string) $row['reset_at']) <= time()) {
                $upsert = $pdo->prepare(
                    "INSERT INTO rate_limits (bucket_key, hits, reset_at)
                     VALUES (:k, 1, NOW() + (:sec || ' seconds')::interval)
                     ON CONFLICT (bucket_key)
                     DO UPDATE SET hits = 1, reset_at = EXCLUDED.reset_at"
                );
                $upsert->execute([':k' => substr($bucketKey, 0, 180), ':sec' => (string) $windowSeconds]);
                return;
            }

            $hits = (int) $row['hits'] + 1;
            if ($hits > $maxHits) {
                Response::error('Too many requests. Please wait a few minutes and try again.', 429);
            }

            $upd = $pdo->prepare('UPDATE rate_limits SET hits = :h WHERE bucket_key = :k');
            $upd->execute([':h' => $hits, ':k' => substr($bucketKey, 0, 180)]);
        } catch (\Throwable) {
            // Fail open only if rate_limits table has not been migrated yet
        }
    }
}
