<?php

declare(strict_types=1);

namespace SkySoft\Config;

use PDO;
use PDOException;
use RuntimeException;

/**
 * PostgreSQL PDO Singleton Connection Manager.
 */
final class Database
{
    private static ?PDO $instance = null;

    public static function connection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $host = Env::get('DB_HOST', '127.0.0.1');
        $port = Env::get('DB_PORT', '5432');
        $dbname = Env::get('DB_DATABASE', 'skysoft_academy');
        $user = Env::get('DB_USERNAME', 'postgres');
        $password = Env::get('DB_PASSWORD', '');

        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $host, $port, $dbname);

        try {
            self::$instance = new PDO($dsn, $user, $password, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed: ' . $e->getMessage(), 500, $e);
        }

        return self::$instance;
    }
}
