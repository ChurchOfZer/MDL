<?php
declare(strict_types=1);

final class Http
{
    /** Returned by a handler that already sent its own response (file downloads). */
    public const SENT = '__sent__';

    private static ?array $body = null;

    public static function method(): string
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        return $method === 'HEAD' ? 'GET' : $method; // the web server leaves the body out
    }

    /** The route path, without the /api prefix: "/api/posts/3" -> "/posts/3". */
    public static function path(): string
    {
        $uri = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
        if (!str_contains($uri, '/api/') && preg_match('#/(conversations/[^/]+|arguments(/[^/]+)?|(en/)?blog/[^/]+)/?$#', $uri, $m)) {
            $uri = $m[0]; // a conversation, its text or an article: the only pages served here outside /api
        } elseif (preg_match('#/api(/.*)?$#', $uri, $m)) {
            $uri = $m[1] ?? '/';
        }
        return rtrim($uri, '/') ?: '/';
    }

    public static function input(): array
    {
        if (self::$body !== null) {
            return self::$body;
        }
        $type = $_SERVER['CONTENT_TYPE'] ?? '';
        if (str_contains($type, 'application/json')) {
            $raw = file_get_contents('php://input') ?: '';
            $data = $raw === '' ? [] : json_decode($raw, true);
            if (!is_array($data)) {
                throw new HttpError(400, 'Requête invalide.');
            }
            return self::$body = $data;
        }
        return self::$body = $_POST;
    }

    public static function header(string $name): string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return (string) ($_SERVER[$key] ?? '');
    }

    public static function ip(): string
    {
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    }

    public static function json(mixed $data, ?int $status = null): void
    {
        if ($status !== null) {
            http_response_code($status);
        }
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    public static function created(array $data): array
    {
        http_response_code(201);
        return $data;
    }

    public static function download(string $bytes, string $filename, string $mime): string
    {
        header('Content-Type: ' . $mime);
        header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"');
        header('Content-Length: ' . strlen($bytes));
        header('Cache-Control: no-store');
        echo $bytes;
        return self::SENT;
    }

    /** Sends a .zip from the disk. Ranges are supported, so the browser can resume a download that was cut. */
    public static function sendFile(string $file, string $filename, string $etag): string
    {
        $size = (int) filesize($file);
        [$start, $end] = [0, $size - 1];
        $ifRange = self::header('If-Range');
        if (preg_match('/^bytes=(\d+)-(\d*)$/', self::header('Range'), $m) && ($ifRange === '' || $ifRange === "\"$etag\"")) {
            $start = (int) $m[1];
            $end = $m[2] === '' ? $end : min($end, (int) $m[2]);
            if ($start > $end) {
                header("Content-Range: bytes */$size");
                throw new HttpError(416, 'Portion de fichier invalide.');
            }
            http_response_code(206);
            header("Content-Range: bytes $start-$end/$size");
        }
        set_time_limit(0);
        while (ob_get_level()) {
            ob_end_clean();
        }
        header('Content-Type: application/zip');
        header("Content-Disposition: attachment; filename=\"$filename\"");
        header('Content-Length: ' . ($end - $start + 1));
        header('Accept-Ranges: bytes');
        header("ETag: \"$etag\"");
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        $in = fopen($file, 'rb');
        fseek($in, $start);
        for ($left = $end - $start + 1; $left > 0 && !connection_aborted(); $left -= strlen($chunk)) {
            $chunk = fread($in, min(1 << 20, $left));
            if ($chunk === false || $chunk === '') {
                break;
            }
            echo $chunk;
            flush();
        }
        fclose($in);
        return self::SENT;
    }
}
