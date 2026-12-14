<?php

declare(strict_types=1);

namespace SkySoft\Services;

use RuntimeException;
use SkySoft\Config\Env;

/**
 * Standards-compliant HS256 JSON Web Token service using native OpenSSL/HMAC.
 */
final class JwtService
{
    private string $secret;
    private int $ttl;

    public function __construct()
    {
        $this->secret = Env::get('JWT_SECRET', 'dev-insecure-skysoft-academy-secret-change-me') ?? '';
        $this->ttl = Env::getInt('JWT_TTL_SECONDS', 86400);
    }

    /**
     * @param array<string, mixed> $claims
     */
    public function encode(array $claims): string
    {
        $now = time();
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $payload = array_merge([
            'iss' => Env::get('APP_URL', 'https://skysoftacademy.ac.ke'),
            'iat' => $now,
            'exp' => $now + $this->ttl,
        ], $claims);

        $headerB64 = self::base64UrlEncode((string) json_encode($header));
        $payloadB64 = self::base64UrlEncode((string) json_encode($payload));
        $signature = hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $this->secret, true);
        $sigB64 = self::base64UrlEncode($signature);

        return "{$headerB64}.{$payloadB64}.{$sigB64}";
    }

    /**
     * @return array<string, mixed>
     */
    public function decode(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new RuntimeException('Malformed JWT token.', 401);
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;
        $expectedSig = self::base64UrlEncode(
            hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $this->secret, true)
        );

        if (!hash_equals($expectedSig, $sigB64)) {
            throw new RuntimeException('Invalid JWT signature.', 401);
        }

        $payload = json_decode(self::base64UrlDecode($payloadB64), true);
        if (!is_array($payload)) {
            throw new RuntimeException('Invalid JWT payload.', 401);
        }

        if (isset($payload['exp']) && time() >= (int) $payload['exp']) {
            throw new RuntimeException('Session expired. Please sign in again.', 401);
        }

        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return (string) base64_decode(strtr($data, '-_', '+/'));
    }
}
