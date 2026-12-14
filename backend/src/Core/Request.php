<?php

declare(strict_types=1);

namespace SkySoft\Core;

/**
 * Encapsulates an incoming HTTP REST request.
 */
final class Request
{
    public readonly string $method;
    public readonly string $path;
    /** @var array<string, mixed> */
    public readonly array $query;
    /** @var array<string, mixed> */
    public readonly array $body;
    public readonly string $rawBody;
    /** @var array<string, string> */
    public readonly array $headers;
    /** @var array<string, string> */
    public array $params = [];
    /** @var array<string, mixed>|null */
    public ?array $user = null;

    public function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        $parsedPath = parse_url($uri, PHP_URL_PATH);
        $this->path = rtrim((string) ($parsedPath ?: '/'), '/') ?: '/';
        $this->query = $_GET;

        $this->rawBody = (string) file_get_contents('php://input');
        $decoded = json_decode($this->rawBody, true);
        $this->body = is_array($decoded) ? $decoded : ($_POST ?: []);

        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (str_starts_with($key, 'HTTP_')) {
                $name = strtolower(str_replace('_', '-', substr($key, 5)));
                $headers[$name] = (string) $value;
            }
        }
        if (isset($_SERVER['CONTENT_TYPE'])) {
            $headers['content-type'] = (string) $_SERVER['CONTENT_TYPE'];
        }
        if (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION']) && !isset($headers['authorization'])) {
            $headers['authorization'] = (string) $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
        }
        $this->headers = $headers;
    }

    public function bearerToken(): ?string
    {
        $auth = $this->headers['authorization'] ?? '';
        if (preg_match('/^Bearer\s+(.+)$/i', trim($auth), $matches)) {
            return trim($matches[1]);
        }
        if (!empty($this->query['token']) && is_string($this->query['token'])) {
            return trim($this->query['token']);
        }
        return null;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $default;
    }

    public function queryParam(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function ip(): string
    {
        $forwarded = $this->headers['x-forwarded-for'] ?? '';
        if ($forwarded !== '') {
            return trim(explode(',', $forwarded)[0]);
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
    }
}
