<?php

declare(strict_types=1);

namespace SkySoft\Services;

use InvalidArgumentException;
use RuntimeException;

/**
 * Secure Multipart File Upload Service for Course Covers, Lab Resources & Student Submissions.
 */
final class UploadService
{
    private const MAX_BYTES = 26214400; // 25 MB

    /** @var array<string, list<string>> */
    private const ALLOWED_EXTENSIONS = [
        'covers' => ['jpg', 'jpeg', 'png', 'webp'],
        'resources' => ['pdf', 'zip', 'csv', 'json', 'txt', 'md', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'pcapng', 'sql', 'png', 'jpg', 'jpeg'],
        'submissions' => ['pdf', 'zip', 'txt', 'md', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'csv', 'json'],
    ];

    /**
     * @param array<string, mixed> $file Entry from $_FILES['file']
     * @return array{file_url: string, original_name: string, file_type: string, file_size_label: string}
     */
    public static function store(array $file, string $category = 'resources'): array
    {
        if (!isset(self::ALLOWED_EXTENSIONS[$category])) {
            $category = 'resources';
        }

        $err = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($err !== UPLOAD_ERR_OK) {
            throw new InvalidArgumentException('File upload failed (error code ' . $err . ').');
        }

        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > self::MAX_BYTES) {
            throw new InvalidArgumentException('File size must be between 1 byte and 25 MB.');
        }

        $originalName = basename((string) ($file['name'] ?? 'upload'));
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
        if (!in_array($ext, self::ALLOWED_EXTENSIONS[$category], true)) {
            throw new InvalidArgumentException(
                'Unsupported file type .' . $ext . '. Allowed: ' . implode(', ', self::ALLOWED_EXTENSIONS[$category])
            );
        }

        // Resolve web-accessible uploads directory (works on both cPanel docroot and local backend/public)
        $projectRoot = dirname(__DIR__, 3);
        $publicRoot = is_file($projectRoot . '/index.html')
            ? $projectRoot
            : dirname(__DIR__, 2) . '/public';

        $targetDir = $publicRoot . '/uploads/' . $category;
        if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true)) {
            throw new RuntimeException('Unable to create upload directory on server.');
        }

        $safeBase = preg_replace('/[^a-zA-Z0-9_-]/', '-', pathinfo($originalName, PATHINFO_FILENAME)) ?: 'file';
        $safeBase = substr(trim($safeBase, '-'), 0, 50) ?: 'file';
        $storedName = $safeBase . '-' . date('YmdHis') . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
        $destPath = $targetDir . '/' . $storedName;

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if (!is_uploaded_file($tmpPath) || !@move_uploaded_file($tmpPath, $destPath)) {
            throw new RuntimeException('Failed to persist uploaded file.');
        }

        return [
            'file_url' => '/uploads/' . $category . '/' . $storedName,
            'original_name' => $originalName,
            'file_type' => strtoupper($ext),
            'file_size_label' => self::formatBytes($size),
        ];
    }

    private static function formatBytes(int $bytes): string
    {
        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2) . ' MB';
        }
        return max(1, (int) round($bytes / 1024)) . ' KB';
    }
}
