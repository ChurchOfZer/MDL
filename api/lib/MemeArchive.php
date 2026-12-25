<?php
declare(strict_types=1);

/**
 * « Tout télécharger » in Mèmes Libres: a .zip of the whole gallery, or of one album, named after the titles.
 * It is made on the first request and kept in mdl-storage/memes/ until the images, their titles or the albums
 * change; a new one then replaces it, so there is never more than one for the gallery and one per album.
 */
final class MemeArchive
{
    /** @return array{0: string, 1: string} the archive, and the name to give it on the visitor's computer */
    public static function get(?int $albumId): array
    {
        $names = array_column(Memes::albums(false), 'name', 'id');
        $memes = array_values(array_filter(Memes::list(), static fn(array $m): bool => $albumId === null || $m['album_id'] === $albumId));
        if (!$memes) {
            throw HttpError::notFound('Aucune image à télécharger.');
        }
        $content = [];
        foreach ($memes as $m) {
            // Inside an album's own archive, no need for a folder.
            $folder = $albumId === null && $m['album_id'] !== null ? self::fileName($names[$m['album_id']] ?? '') . '/' : '';
            $content[] = [$m['url'], $folder . self::fileName($m['title']), pathinfo($m['url'], PATHINFO_EXTENSION)];
        }
        $key = $albumId ?? 'tous';
        $file = self::dir() . "/$key-" . substr(hash('sha256', json_encode($content, JSON_THROW_ON_ERROR)), 0, 20) . '.zip';
        if (!is_file($file)) {
            self::build($file, $content);
        }
        return [$file, 'memes-libres' . ($albumId === null ? '' : '-' . (Util::slug($names[$albumId]) ?: $albumId)) . '.zip'];
    }

    private static function build(string $file, array $content): void
    {
        set_time_limit(0);
        ignore_user_abort(true);
        $lock = fopen(self::dir() . '/.lock', 'c');
        flock($lock, LOCK_EX);
        clearstatcache();
        if (is_file($file)) {
            return; // another visitor asked at the same time, and it is ready now
        }
        $tmp = self::dir() . '/new.tmp';
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Could not create the archive of memes');
        }
        $used = [];
        foreach ($content as [$url, $name, $extension]) {
            $path = Uploads::path($url);
            if ($path === null) {
                continue;
            }
            // Two images may have the same title, and Windows doesn't tell "A" from "a".
            for ($n = 1, $entry = "$name.$extension"; isset($used[mb_strtolower($entry)]); $entry = "$name (" . ++$n . ").$extension");
            $used[mb_strtolower($entry)] = true;
            $zip->addFile($path, $entry);
            $zip->setCompressionName($entry, ZipArchive::CM_STORE); // images are compressed already
        }
        if (!$used) {
            $zip->unchangeAll();
            @$zip->close();
            throw HttpError::notFound('Aucune image à télécharger.');
        }
        if (!$zip->close()) {
            throw new RuntimeException('Could not write the archive of memes');
        }
        rename($tmp, $file);
        self::removeOthers($file);
    }

    /** Deletes the previous archive of the same images, and those of albums that no longer exist. */
    private static function removeOthers(string $file): void
    {
        $key = static fn(string $f): string => strstr(basename($f), '-', true);
        $albums = array_map('strval', array_column(Memes::albums(false), 'id'));
        foreach (glob(self::dir() . '/*-*.zip') ?: [] as $f) {
            if ($f !== $file && ($key($f) === $key($file) || ($key($f) !== 'tous' && !in_array($key($f), $albums, true)))) {
                @unlink($f);
            }
        }
    }

    /** A title as a file name that Windows, macOS and Linux all accept. */
    private static function fileName(string $title): string
    {
        $name = preg_replace(['#[\\\\/:*?"<>|\x00-\x1f\x7f]+#u', '/\s+/u'], ' ', $title) ?? '';
        $name = trim(mb_substr(trim($name, ' .'), 0, 100), ' .');
        if ($name === '') {
            return 'image';
        }
        return preg_match('/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i', $name) ? "_$name" : $name;
    }

    private static function dir(): string
    {
        $dir = Config::storageDir() . '/memes';
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new RuntimeException("Could not create $dir");
        }
        return $dir;
    }
}
