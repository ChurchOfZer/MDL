<?php
declare(strict_types=1);

/**
 * « Mèmes Libres »: the public image gallery. Administrators send files or whole folders (one album per
 * folder). Each image is stored under uploads/memes/YYYY/MM/ in two sizes: one to read (at most MAX_SIDE
 * pixels) and a light thumbnail for the grid. Photos are always re-encoded, which drops their hidden
 * data (GPS position, camera…).
 */
final class Memes
{
    public const MAX_BULK = 5000;
    private const MAX_BYTES = 20 * 1024 * 1024;
    private const MAX_PIXELS = 40_000_000;
    private const MAX_SIDE = 2000;
    private const KEEP_BYTES = 1024 * 1024;
    private const THUMB_WIDTH = 560;
    private const TYPES = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp'];

    /** Newest batch first; inside a batch, in the order of the files. */
    public static function list(): array
    {
        return array_map(self::shape(...), Db::all('SELECT * FROM memes ORDER BY position, id'));
    }

    /** Albums by name. Empty ones are only useful to administrators. */
    public static function albums(bool $withEmpty): array
    {
        $rows = Db::all('SELECT a.id, a.name, a.name_en, COUNT(m.id) AS n FROM meme_albums a LEFT JOIN memes m ON m.album_id = a.id GROUP BY a.id, a.name, a.name_en');
        $albums = array_map(static fn(array $a): array => ['id' => (int) $a['id'], 'name' => $a['name'], 'name_en' => $a['name_en'] ?? '', 'count' => (int) $a['n']], $rows);
        if (!$withEmpty) {
            $albums = array_values(array_filter($albums, static fn(array $a): bool => $a['count'] > 0));
        }
        usort($albums, static fn(array $a, array $b): int => strnatcmp(Util::ascii($a['name']), Util::ascii($b['name'])) ?: $a['id'] <=> $b['id']);
        return $albums;
    }

    /** The album of that name (ignoring case and accents), created if there is none. */
    public static function albumNamed(string $name): int
    {
        return self::findAlbum($name) ?? Db::insert('meme_albums', ['name' => $name, 'created_at' => Util::now()]);
    }

    public static function findAlbum(string $name): ?int
    {
        foreach (Db::all('SELECT id, name FROM meme_albums ORDER BY id') as $a) {
            if (Util::ascii($a['name']) === Util::ascii($name)) {
                return (int) $a['id'];
            }
        }
        return null;
    }

    /** A valid album id, or null for "no album". */
    public static function albumId(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }
        $id = filter_var($value, FILTER_VALIDATE_INT);
        if ($id === false || !Db::val('SELECT id FROM meme_albums WHERE id = ?', [$id])) {
            throw new HttpError(422, 'Cet album n\'existe pas.', ['album_id' => 'Album introuvable.']);
        }
        return $id;
    }

    /** The albums these images are in. */
    public static function albumsOf(array $ids): array
    {
        $albums = [];
        foreach (array_chunk($ids, 500) as $chunk) {
            $rows = Db::all('SELECT DISTINCT album_id FROM memes WHERE album_id IS NOT NULL AND id IN (' . Db::placeholders($chunk) . ')', $chunk);
            array_push($albums, ...array_map('intval', array_column($rows, 'album_id')));
        }
        return array_values(array_unique($albums));
    }

    /** Deletes those of these albums that have no image left. Returns their names. */
    public static function dropEmpty(array $albumIds): array
    {
        $names = [];
        foreach ($albumIds as $id) {
            $name = Db::val('SELECT name FROM meme_albums WHERE id = ?', [$id]);
            if ($name && Db::exec('DELETE FROM meme_albums WHERE id = ? AND NOT EXISTS (SELECT 1 FROM memes WHERE album_id = ?)', [$id, $id])) {
                $names[] = $name;
            }
        }
        return $names;
    }

    /** First of $count free positions, ahead of everything already in the gallery. */
    public static function reserve(int $count): int
    {
        return (int) Db::val('SELECT COALESCE(MIN(position), 0) FROM memes') - $count;
    }

    /** @return array{0: array, 1: bool} the image, and whether it was already in the gallery */
    public static function add(array $file, string $title, ?int $albumId, ?int $position, int $authorId): array
    {
        $type = self::check($file);
        $hash = (string) sha1_file($file['tmp_name']);
        if ($existing = self::byHash($hash)) {
            return [$existing, true];
        }
        [$url, $thumb, $width, $height] = self::store($file['tmp_name'], $type);
        try {
            $id = Db::insert('memes', [
                'album_id' => $albumId,
                'author_id' => $authorId,
                'title' => $title,
                'url' => $url,
                'thumb_url' => $thumb,
                'width' => $width,
                'height' => $height,
                'hash' => $hash,
                'position' => $position ?? self::reserve(1),
                'created_at' => Util::now(),
            ]);
        } catch (Throwable $e) {
            self::unlink([$url, $thumb]);
            // The same picture twice in one batch, sent in parallel: the other request won.
            if ($existing = self::byHash($hash)) {
                return [$existing, true];
            }
            throw $e;
        }
        return [self::find($id), false];
    }

    public static function find(int $id): ?array
    {
        $row = Db::one('SELECT * FROM memes WHERE id = ?', [$id]);
        return $row ? self::shape($row) : null;
    }

    /** Deletes images and their files. Returns how many there were. */
    public static function delete(array $ids): int
    {
        $n = 0;
        foreach (array_chunk($ids, 500) as $chunk) {
            $in = Db::placeholders($chunk);
            $rows = Db::all("SELECT url, thumb_url FROM memes WHERE id IN ($in)", $chunk);
            $n += Db::exec("DELETE FROM memes WHERE id IN ($in)", $chunk);
            foreach ($rows as $r) {
                self::unlink([$r['url'], $r['thumb_url']]);
            }
        }
        return $n;
    }

    /** The list of ids of a bulk action. */
    public static function ids(): array
    {
        $ids = Http::input()['ids'] ?? null;
        if (!is_array($ids) || !array_is_list($ids) || !$ids || count($ids) > self::MAX_BULK
            || array_filter($ids, static fn(mixed $i): bool => !is_int($i))) {
            throw new HttpError(422, 'Sélection invalide.');
        }
        return array_values(array_unique($ids));
    }

    private static function byHash(string $hash): ?array
    {
        $row = Db::one('SELECT * FROM memes WHERE hash = ?', [$hash]);
        return $row ? self::shape($row) : null;
    }

    private static function shape(array $m): array
    {
        return [
            'id' => (int) $m['id'],
            'album_id' => $m['album_id'] === null ? null : (int) $m['album_id'],
            'title' => $m['title'],
            'description' => $m['description'],
            'url' => $m['url'],
            'thumb' => $m['thumb_url'],
            'width' => (int) $m['width'],
            'height' => (int) $m['height'],
        ];
    }

    /** Checks an uploaded file and returns its IMAGETYPE_*. */
    private static function check(array $file): int
    {
        $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || ($file['size'] ?? 0) > self::MAX_BYTES) {
            throw new HttpError(422, 'Image trop lourde (20 Mo maximum).');
        }
        if ($error !== UPLOAD_ERR_OK) {
            throw new HttpError(422, 'Aucune image reçue.');
        }
        $info = @getimagesize($file['tmp_name']);
        if (!$info || !isset(self::TYPES[$info[2]])) {
            throw new HttpError(422, 'Format non pris en charge : JPG, PNG, GIF ou WebP.');
        }
        if ($info[0] * $info[1] > self::MAX_PIXELS) {
            throw new HttpError(422, 'Image trop grande (40 millions de pixels maximum).');
        }
        return $info[2];
    }

    /** Writes both sizes. @return array{0: string, 1: string, 2: int, 3: int} url, thumbnail url, width, height */
    private static function store(string $tmp, int $type): array
    {
        // Decoding a large picture takes about 5 bytes per pixel: more than the usual 128 MB limit.
        if (($limit = ini_parse_quantity((string) ini_get('memory_limit'))) > 0 && $limit < 512 * 1024 * 1024) {
            @ini_set('memory_limit', '512M');
        }
        $bytes = (string) file_get_contents($tmp);
        $img = @imagecreatefromstring($bytes);
        if (!$img) {
            throw new HttpError(422, 'Image illisible (fichier abîmé, ou WebP animé).');
        }
        if ($type === IMAGETYPE_JPEG) {
            $img = self::upright($img, $tmp);
        }
        $w = imagesx($img);
        $h = imagesy($img);

        // GIFs keep their animation, and small drawings their exact pixels. The rest becomes a JPEG.
        $keep = $type === IMAGETYPE_GIF
            || ($type !== IMAGETYPE_JPEG && strlen($bytes) <= self::KEEP_BYTES && max($w, $h) <= self::MAX_SIDE);
        if ($keep) {
            $ext = self::TYPES[$type];
        } else {
            $full = self::resize($img, min(1, self::MAX_SIDE / max($w, $h)));
            [$bytes, $ext, $w, $h] = [self::jpeg($full, 88), 'jpg', imagesx($full), imagesy($full)];
        }
        $thumb = self::jpeg(self::resize($img, min(1, self::THUMB_WIDTH / $w, 4 * self::THUMB_WIDTH / $h)), 80);

        $base = Uploads::newPath('memes/' . gmdate('Y/m'));
        Uploads::write("$base.$ext", $bytes);
        Uploads::write("$base-s.jpg", $thumb);
        return [Uploads::url("$base.$ext"), Uploads::url("$base-s.jpg"), $w, $h];
    }

    /** Phones store photos lying down with a note saying how to turn them; re-encoding would lose the note. */
    public static function upright(GdImage $img, string $file): GdImage
    {
        if (!function_exists('exif_read_data')) {
            return $img;
        }
        $orientation = (int) ((@exif_read_data($file) ?: [])['Orientation'] ?? 1);
        if (in_array($orientation, [2, 4, 5, 7], true)) {
            imageflip($img, $orientation === 4 ? IMG_FLIP_VERTICAL : IMG_FLIP_HORIZONTAL);
        }
        $angle = [3 => 180, 5 => 90, 6 => -90, 7 => -90, 8 => 90][$orientation] ?? 0;
        return $angle ? (imagerotate($img, $angle, 0) ?: $img) : $img;
    }

    /** A copy at that scale, on white where the picture is transparent. */
    private static function resize(GdImage $src, float $scale): GdImage
    {
        $w = max(1, (int) round(imagesx($src) * $scale));
        $h = max(1, (int) round(imagesy($src) * $scale));
        $img = imagecreatetruecolor($w, $h);
        imagefill($img, 0, 0, imagecolorallocate($img, 255, 255, 255));
        imagecopyresampled($img, $src, 0, 0, 0, 0, $w, $h, imagesx($src), imagesy($src));
        return $img;
    }

    private static function jpeg(GdImage $img, int $quality): string
    {
        imageinterlace($img, true);
        ob_start();
        imagejpeg($img, null, $quality);
        return (string) ob_get_clean();
    }

    private static function unlink(array $urls): void
    {
        foreach ($urls as $url) {
            Uploads::delete($url);
        }
    }
}
