<?php

declare(strict_types=1);

namespace SkySoft\Core;

/**
 * Minimalist REST Router with {param} capture and role-based middleware.
 */
final class Router
{
    /**
     * @var list<array{method: string, pattern: string, regex: string, handler: callable, roles: list<string>|null}>
     */
    private array $routes = [];

    /**
     * @param list<string>|null $roles Null = public route, [] = any authenticated user, ['admin'] = RBAC restricted
     */
    public function add(string $method, string $pattern, callable $handler, ?array $roles = null): void
    {
        $normalized = rtrim($pattern, '/') ?: '/';
        $regex = preg_replace('/\{([a-zA-Z0-9_]+)\}/', '(?P<$1>[^/]+)', $normalized);
        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'regex' => '#^' . $regex . '$#',
            'handler' => $handler,
            'roles' => $roles,
        ];
    }

    public function get(string $pattern, callable $handler, ?array $roles = null): void
    {
        $this->add('GET', $pattern, $handler, $roles);
    }

    public function post(string $pattern, callable $handler, ?array $roles = null): void
    {
        $this->add('POST', $pattern, $handler, $roles);
    }

    public function put(string $pattern, callable $handler, ?array $roles = null): void
    {
        $this->add('PUT', $pattern, $handler, $roles);
    }

    public function patch(string $pattern, callable $handler, ?array $roles = null): void
    {
        $this->add('PATCH', $pattern, $handler, $roles);
    }

    public function delete(string $pattern, callable $handler, ?array $roles = null): void
    {
        $this->add('DELETE', $pattern, $handler, $roles);
    }

    public function dispatch(Request $request): void
    {
        foreach ($this->routes as $route) {
            if ($route['method'] !== $request->method) {
                continue;
            }
            if (!preg_match($route['regex'], $request->path, $matches)) {
                continue;
            }

            $params = [];
            foreach ($matches as $key => $val) {
                if (is_string($key)) {
                    $params[$key] = urldecode($val);
                }
            }
            $request->params = $params;

            if ($route['roles'] !== null) {
                AuthMiddleware::authenticate($request, $route['roles']);
            } else {
                AuthMiddleware::attachOptionalUser($request);
            }

            ($route['handler'])($request);
            return;
        }

        Response::error('Route not found: ' . $request->method . ' ' . $request->path, 404);
    }
}
