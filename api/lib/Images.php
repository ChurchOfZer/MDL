<?php
declare(strict_types=1);

/** Reading and writing of the small pictures made here: link previews and book covers. */
final class Images
{
    public const MAX_BYTES = 12 * 1024 * 1024;
    private const MAX_PIXELS = 40_000_000;
    private const TYPES = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_GIF, IMAGETYPE_WEBP];
    private const DATA_PREFIX = 'data:image/jpeg;base64,';

    /** The picture of an uploaded file, the right way up. */
    public static function fromUpload(array $file): GdImage
    {
        $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || ($file['size'] ?? 0) > self::MAX_BYTES) {
            throw new HttpError(422, 'Image trop lourde (12 Mo maximum).');
        }
        if ($error !== UPLOAD_ERR_OK) {
            throw new HttpError(422, 'Aucune image reçue.');
        }
        return Memes::upright(self::decode((string) file_get_contents($file['tmp_name'])), $file['tmp_name']);
    }

    public static function decode(string $bytes): GdImage
    {
        $info = @getimagesizefromstring($bytes);
        if (!$info || !in_array($info[2], self::TYPES, true)) {
            throw new HttpError(422, 'Format non pris en charge : JPG, PNG, GIF ou WebP.');
        }
        if ($info[0] * $info[1] > self::MAX_PIXELS) {
            throw new HttpError(422, 'Image trop grande (40 millions de pixels maximum).');
        }
        if (($limit = ini_parse_quantity((string) ini_get('memory_limit'))) > 0 && $limit < 512 * 1024 * 1024) {
            @ini_set('memory_limit', '512M');
        }
        $img = @imagecreatefromstring($bytes);
        if (!$img) {
            throw new HttpError(422, 'Image illisible (fichier abîmé, ou WebP animé).');
        }
        imagepalettetotruecolor($img);
        return $img;
    }

    public static function jpeg(GdImage $img): string
    {
        imageinterlace($img, true);
        ob_start();
        imagejpeg($img, null, 82);
        return (string) ob_get_clean();
    }

    /** What an edit form shows and sends back when it is saved: nothing is stored before that. */
    public static function toDataUrl(string $jpeg): string
    {
        return self::DATA_PREFIX . base64_encode($jpeg);
    }

    /**
     * The JPEG bytes sent back by an edit form.
     * @param callable(int, int): bool $sizeOk whether a picture of that width and height can come from here
     */
    public static function fromDataUrl(mixed $value, string $field, callable $sizeOk): string
    {
        $jpeg = is_string($value) && str_starts_with($value, self::DATA_PREFIX)
            ? base64_decode(substr($value, strlen(self::DATA_PREFIX)), true) : false;
        $info = $jpeg ? @getimagesizefromstring($jpeg) : false;
        if (!$info || $info[2] !== IMAGETYPE_JPEG || !$sizeOk($info[0], $info[1]) || !@imagecreatefromstring($jpeg)) {
            throw new HttpError(422, 'Image invalide.', [$field => 'Image invalide.']);
        }
        return $jpeg;
    }

    /** Stores JPEG bytes in a subfolder of uploads and returns their address, relative to the site folder. */
    public static function store(string $jpeg, string $folder): string
    {
        $path = Uploads::newPath($folder) . '.jpg';
        Uploads::write($path, $jpeg);
        return Uploads::url($path);
    }
}
