<?php

declare(strict_types=1);

namespace SkySoft\Core;

/**
 * Standardized JSON & binary HTTP response sender.
 */
final class Response
{
    /**
     * @param array<string, mixed>|list<mixed> $data
     */
    public static function json(array $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function error(string $message, int $status = 400, array $details = []): never
    {
        $payload = [
            'success' => false,
            'error' => $message,
        ];
        if (!empty($details)) {
            $payload['details'] = $details;
        }
        self::json($payload, $status);
    }

    public static function pdf(string $binary, string $filename): never
    {
        http_response_code(200);
        header('Content-Type: application/pdf');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) . '"');
        header('Content-Length: ' . strlen($binary));
        header('Cache-Control: private, max-age=0, must-revalidate');
        echo $binary;
        exit;
    }

    public static function csv(string $csvContent, string $filename): never
    {
        http_response_code(200);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) . '"');
        header('Cache-Control: private, max-age=0, must-revalidate');
        echo "\xEF\xBB\xBF" . $csvContent; // UTF-8 BOM for clean Excel opening
        exit;
    }
}
