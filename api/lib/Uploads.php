<?php
declare(strict_types=1);

/**
 * The uploads folder. Blog and wiki images are validated as real images, renamed randomly and stored under
 * uploads/YYYY/MM/. Memes manage their own sizes (see Memes) and use the helpers below.
 */
final class Uploads
{
    private const MAX_BYTES = 6 * 1024 * 1024;
    private const TYPES = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp'];

    public static function storeImage(array $file): string
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            $tooBig = in_array($file['error'] ?? 0, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true);
            throw new HttpError(422, $tooBig ? 'Image trop lourde (6 Mo maximum).' : 'Aucune image reçue.');
        }
        if ($file['size'] > self::MAX_BYTES) {
            throw new HttpError(422, 'Image trop lourde (6 Mo maximum).');
        }
        $info = @getimagesize($file['tmp_name']);
        if (!$info || !isset(self::TYPES[$info[2]])) {
            throw new HttpError(422, 'Format non pris en charge : JPG, PNG, GIF ou WebP.');
        }
        $root = self::dir();
        $sub = gmdate('Y/m');
        if (!is_dir("$root/$sub")) {
            mkdir("$root/$sub", 0775, true);
        }
        $name = bin2hex(random_bytes(10)) . '.' . self::TYPES[$info[2]];
        $dest = "$root/$sub/$name";
        $moved = is_uploaded_file($file['tmp_name']) ? move_uploaded_file($file['tmp_name'], $dest) : rename($file['tmp_name'], $dest);
        if (!$moved) {
            throw new RuntimeException("Could not store upload in $dest");
        }
        // Relative to the site folder ("uploads/…"), so content keeps working if the site moves.
        return self::url("$sub/$name");
    }

    /** A new random path in a subfolder of uploads (created if needed), without extension: "memes/2026/12/3f9c…". */
    public static function newPath(string $sub): string
    {
        $dir = self::dir() . "/$sub";
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            throw new RuntimeException("Could not create $dir");
        }
        return "$sub/" . bin2hex(random_bytes(10));
    }

    public static function write(string $path, string $bytes): void
    {
        if (file_put_contents(self::dir() . "/$path", $bytes) !== strlen($bytes)) {
            throw new RuntimeException("Could not store upload in $path");
        }
    }

    /** Address of a stored path, relative to the site folder: "uploads/memes/…". */
    public static function url(string $path): string
    {
        return self::urlRoot() . "/$path";
    }

    /** Deletes a stored file from its address. A file already gone is not an error. */
    public static function delete(string $url): void
    {
        $file = self::path($url);
        if ($file !== null) {
            @unlink($file);
        }
    }

    /** Where a stored file is on the disk, from its address. Null if it isn't there. */
    public static function path(string $url): ?string
    {
        $root = self::urlRoot() . '/';
        $file = self::dir() . '/' . substr($url, strlen($root));
        return str_starts_with($url, $root) && !str_contains($url, '..') && is_file($file) ? $file : null;
    }

    private static function urlRoot(): string
    {
        return rtrim((string) Config::get('uploads_url', 'uploads'), '/');
    }

    /** Whether a stored path already holds this exact content (size and CRC-32, as listed in a .zip). */
    public static function has(string $path, int $size, int $crc): bool
    {
        $file = self::dir() . "/$path";
        return is_file($file) && filesize($file) === $size && hash_file('crc32b', $file) === sprintf('%08x', $crc);
    }

    /** Writes a stored path in one go, creating its folder: visitors never get half an image. */
    public static function replace(string $path, string $bytes): void
    {
        $dir = dirname(self::dir() . "/$path");
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            throw new RuntimeException("Could not create $dir");
        }
        self::write("$path.tmp", $bytes);
        rename(self::dir() . "/$path.tmp", self::dir() . "/$path");
    }

    public static function dir(): string
    {
        $dir = rtrim((string) Config::get('uploads_dir'), '/\\');
        if ($dir === '') {
            throw new RuntimeException('uploads_dir is not configured');
        }
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        // Belt and braces: never execute scripts from the uploads folder.
        if (!is_file("$dir/.htaccess")) {
            file_put_contents("$dir/.htaccess", "Options -Indexes -ExecCGI\n<FilesMatch \"\\.(?i:php\\d?|phtml|phar|pl|py|cgi|sh)$\">\n  Require all denied\n</FilesMatch>\n");
        }
        return $dir;
    }

    /** `php -S` only: serve /uploads/... files, since there is no Apache in development. */
    public static function serveDev(): bool
    {
        $path = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '');
        if (!str_starts_with($path, '/uploads/')) {
            return false;
        }
        $file = realpath(rtrim((string) Config::get('uploads_dir'), '/\\') . substr($path, 8));
        $root = realpath((string) Config::get('uploads_dir'));
        if (!$file || !$root || !str_starts_with($file, $root) || !is_file($file)) {
            http_response_code(404);
            return true;
        }
        $type = @getimagesize($file)['mime'] ?? 'application/octet-stream';
        header('Content-Type: ' . $type);
        readfile($file);
        return true;
    }
}
