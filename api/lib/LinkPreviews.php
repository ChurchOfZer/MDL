<?php
declare(strict_types=1);

/**
 * The preview image of each link on the « Liens » page. It comes from the linked site (the image the site
 * gives for shared links, or else the largest one on the page) or from a file chosen by an administrator.
 *
 * Every image is turned into the same WIDTH x HEIGHT tile and stored under uploads/links/, so visitors
 * load it from here: the linked sites are only contacted when an administrator asks for a preview.
 */
final class LinkPreviews
{
    private const WIDTH = 960;
    private const HEIGHT = 504; // 1.91:1, the usual shape of link previews
    private const MAX_PAGE_BYTES = 3 * 1024 * 1024;
    private const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
    private const MAX_PIXELS = 40_000_000;
    private const MAX_REDIRECTS = 6;
    private const MAX_SECONDS = 25; // for one preview, all downloads included
    private const TYPES = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_GIF, IMAGETYPE_WEBP];
    private const DATA_PREFIX = 'data:image/jpeg;base64,';

    // ---- Making a tile -------------------------------------------------------------

    /** The tile of a web page, as JPEG bytes. */
    public static function fromSite(string $url): string
    {
        $deadline = microtime(true) + self::MAX_SECONDS;
        [$page, $body, $type] = self::get($url, 'text/html,application/xhtml+xml,image/*;q=0.8', self::MAX_PAGE_BYTES, $deadline);
        if (str_starts_with($type, 'image/')) {
            return self::tile(self::decode(self::get($page, 'image/*', self::MAX_IMAGE_BYTES, $deadline)[1]));
        }
        foreach (self::candidates($body, $page) as [$address, $minWidth, $minHeight]) {
            try {
                $img = self::decode(self::get($address, 'image/webp,image/png,image/jpeg,image/gif', self::MAX_IMAGE_BYTES, $deadline)[1]);
            } catch (HttpError) {
                continue; // missing or unreadable: try the next one
            }
            if (imagesx($img) >= $minWidth && imagesy($img) >= $minHeight) {
                return self::tile($img);
            }
        }
        throw new HttpError(422, 'Aucune image trouvée sur ce site. Choisissez-en une vous-même.');
    }

    /** The tile of a file sent by an administrator, as JPEG bytes. */
    public static function fromUpload(array $file): string
    {
        $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || ($file['size'] ?? 0) > self::MAX_IMAGE_BYTES) {
            throw new HttpError(422, 'Image trop lourde (12 Mo maximum).');
        }
        if ($error !== UPLOAD_ERR_OK) {
            throw new HttpError(422, 'Aucune image reçue.');
        }
        $img = self::decode((string) file_get_contents($file['tmp_name']));
        return self::tile(Memes::upright($img, $file['tmp_name']));
    }

    /** What the edit form shows and sends back when the link is saved: nothing is stored before that. */
    public static function toDataUrl(string $jpeg): string
    {
        return self::DATA_PREFIX . base64_encode($jpeg);
    }

    /** @return string the JPEG bytes of a tile made by toDataUrl() */
    public static function fromDataUrl(mixed $value): string
    {
        $jpeg = is_string($value) && str_starts_with($value, self::DATA_PREFIX)
            ? base64_decode(substr($value, strlen(self::DATA_PREFIX)), true) : false;
        $info = $jpeg ? @getimagesizefromstring($jpeg) : false;
        if (!$info || [$info[0], $info[1], $info[2]] !== [self::WIDTH, self::HEIGHT, IMAGETYPE_JPEG] || !@imagecreatefromstring($jpeg)) {
            throw new HttpError(422, 'Aperçu invalide.', ['image' => 'Aperçu invalide.']);
        }
        return $jpeg;
    }

    /** Stores a tile and returns its address, relative to the site folder. */
    public static function store(string $jpeg): string
    {
        $path = Uploads::newPath('links') . '.jpg';
        Uploads::write($path, $jpeg);
        return Uploads::url($path);
    }

    // ---- Reading the site ----------------------------------------------------------

    /**
     * Addresses of the images that could stand for the page, best first.
     * @return array<array{0: string, 1: int, 2: int}> address, smallest width and height accepted
     */
    private static function candidates(string $html, string $page): array
    {
        $doc = new DOMDocument();
        if (trim($html) === '' || !@$doc->loadHTML('<?xml encoding="utf-8">' . $html, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_NONET)) {
            return [];
        }
        $base = $page;
        foreach ($doc->getElementsByTagName('base') as $el) {
            $base = self::resolve($el->getAttribute('href'), $page) ?? $page;
            break;
        }

        // 1. The image the site chose for shared links.
        $declared = ['og:image:secure_url' => [], 'og:image' => [], 'og:image:url' => [], 'twitter:image' => [], 'twitter:image:src' => []];
        foreach ($doc->getElementsByTagName('meta') as $el) {
            $name = strtolower($el->getAttribute('property') ?: $el->getAttribute('name'));
            if (isset($declared[$name])) {
                $declared[$name][] = $el->getAttribute('content');
            }
        }
        $found = array_map(static fn(string $u): array => [$u, 80, 80], array_slice(array_merge(...array_values($declared)), 0, 4));

        // 2. The large images of the page: those that give their size first, the largest at the top.
        $sized = $unsized = [];
        foreach ($doc->getElementsByTagName('img') as $el) {
            $w = (int) ($el->getAttribute('data-original-width') ?: $el->getAttribute('width'));
            $h = (int) ($el->getAttribute('data-original-height') ?: $el->getAttribute('height'));
            $src = $el->getAttribute('src');
            if ($src === '' || str_starts_with($src, 'data:')) {
                $src = $el->getAttribute('data-src');
            }
            if ($w && $h) {
                if ($w >= 300 && $h >= 150) {
                    $sized[] = [$w * $h, $src];
                }
            } else {
                $unsized[] = $src;
            }
        }
        usort($sized, static fn(array $a, array $b): int => $b[0] <=> $a[0]);
        foreach ([...array_slice(array_column($sized, 1), 0, 3), ...array_slice($unsized, 0, 4)] as $u) {
            $found[] = [$u, 300, 150];
        }

        // 3. The site's icon, if it is not tiny.
        $icons = [];
        foreach ($doc->getElementsByTagName('link') as $el) {
            $rel = strtolower($el->getAttribute('rel'));
            if ($rel === 'image_src') {
                array_unshift($found, [$el->getAttribute('href'), 80, 80]);
            } elseif (str_contains($rel, 'icon')) {
                $size = (int) $el->getAttribute('sizes') ?: (str_contains($rel, 'apple') ? 180 : 0);
                $icons[] = [$size, $el->getAttribute('href')];
            }
        }
        usort($icons, static fn(array $a, array $b): int => $b[0] <=> $a[0]);
        foreach (array_slice($icons, 0, 2) as [, $u]) {
            $found[] = [$u, 96, 96];
        }

        $out = [];
        foreach ($found as [$u, $w, $h]) {
            $u = self::resolve($u, $base);
            if ($u !== null && !isset($out[$u])) {
                $out[$u] = [$u, $w, $h];
            }
        }
        return array_values($out);
    }

    /** An absolute http(s) address from one written in a page, or null. */
    private static function resolve(string $ref, string $base): ?string
    {
        $ref = trim($ref);
        if ($ref === '') {
            return null;
        }
        $b = parse_url($base);
        $origin = $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : '');
        if (!preg_match('#^[a-z][a-z0-9+.-]*:#i', $ref)) {
            $path = $b['path'] ?? '/';
            $ref = match (true) {
                str_starts_with($ref, '//') => $b['scheme'] . ':' . $ref,
                $ref[0] === '/' => $origin . $ref,
                $ref[0] === '?' => $origin . $path . $ref,
                default => $origin . substr($path, 0, (int) strrpos($path, '/') + 1) . $ref,
            };
        }
        $ref = explode('#', $ref, 2)[0];
        // Spaces and accents are tolerated by browsers, not by servers.
        $ref = (string) preg_replace_callback('/[^\x21-\x7e]/', static fn(array $m): string => rawurlencode($m[0]), $ref);
        return preg_match('#^https?://[^/]#i', $ref) ? $ref : null;
    }

    /**
     * Downloads an address, following redirects one at a time so that each stop is checked: only public
     * web servers, never this server's own network. A page over the limit is cut, an image is refused.
     * @return array{0: string, 1: string, 2: string} final address, content, type
     */
    private static function get(string $url, string $accept, int $maxBytes, float $deadline): array
    {
        for ($i = 0; $i <= self::MAX_REDIRECTS; $i++) {
            [$host, $port, $ip] = self::target($url);
            $left = (int) (($deadline - microtime(true)) * 1000);
            if ($left < 200) {
                throw new HttpError(422, 'Ce site met trop de temps à répondre.');
            }
            $body = '';
            $cut = false;
            $curl = curl_init($url);
            curl_setopt_array($curl, [
                CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_RESOLVE => ["$host:$port:$ip"], // connect to the address that was checked
                CURLOPT_CONNECTTIMEOUT => 8,
                CURLOPT_TIMEOUT_MS => min(15_000, $left),
                CURLOPT_ENCODING => '',
                CURLOPT_USERAGENT => 'MdL-link-preview/1.0',
                CURLOPT_HTTPHEADER => ["Accept: $accept", 'Accept-Language: fr,en;q=0.7'],
                CURLOPT_WRITEFUNCTION => static function ($c, string $chunk) use (&$body, &$cut, $maxBytes): int {
                    $body .= $chunk;
                    if (strlen($body) <= $maxBytes) {
                        return strlen($chunk);
                    }
                    $cut = true;
                    return 0; // stops the download
                },
            ]);
            $ok = curl_exec($curl);
            $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
            $type = strtolower((string) curl_getinfo($curl, CURLINFO_CONTENT_TYPE));
            $next = (string) curl_getinfo($curl, CURLINFO_REDIRECT_URL);
            curl_close($curl);

            if ($status >= 300 && $status < 400 && $next !== '') {
                $url = $next;
                continue;
            }
            if (!$ok && !$cut) {
                throw new HttpError(422, 'Ce site ne répond pas à notre serveur.');
            }
            if ($status !== 200) {
                throw new HttpError(422, "Ce site refuse de répondre à notre serveur (erreur $status).");
            }
            if ($cut && !str_contains($type, 'html') && !str_contains($accept, 'text/html')) {
                throw new HttpError(422, 'Image trop lourde.');
            }
            return [$url, $body, $type];
        }
        throw new HttpError(422, 'Ce site redirige en boucle.');
    }

    /** @return array{0: string, 1: int, 2: string} host, port and public IP address of a URL */
    private static function target(string $url): array
    {
        $p = parse_url($url) ?: [];
        $scheme = strtolower($p['scheme'] ?? '');
        $host = $p['host'] ?? '';
        $port = $p['port'] ?? ($scheme === 'https' ? 443 : 80);
        if (!in_array($scheme, ['http', 'https'], true) || $host === '' || !in_array($port, [80, 443], true)) {
            throw new HttpError(422, 'Adresse invalide.');
        }
        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (@gethostbynamel($host) ?: []);
        if (!$ips) {
            throw new HttpError(422, 'Ce site est introuvable : vérifiez son adresse.');
        }
        foreach ($ips as $ip) {
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_GLOBAL_RANGE)) {
                throw new HttpError(422, 'Adresse invalide.');
            }
        }
        return [$host, $port, $ips[0]];
    }

    // ---- Drawing -------------------------------------------------------------------

    private static function decode(string $bytes): GdImage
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

    /**
     * Fits any picture in the tile: a banner fills it, another shape is shown whole over a blurred copy of
     * itself, and a cut-out logo goes on white or on dark, whichever it stands out from.
     */
    private static function tile(GdImage $src): string
    {
        [$W, $H, $w, $h] = [self::WIDTH, self::HEIGHT, imagesx($src), imagesy($src)];
        $out = imagecreatetruecolor($W, $H);
        $light = self::logoLightness($src);
        if ($light !== null) {
            imagefill($out, 0, 0, $light > 0.6 ? imagecolorallocate($out, 20, 25, 29) : imagecolorallocate($out, 255, 255, 255));
            $scale = min(0.84 * $W / $w, 0.8 * $H / $h, 2);
        } elseif ($w / $h >= 1.7 && $w / $h <= 2.15) {
            self::cover($out, $src);
            return self::jpeg($out);
        } else {
            // Blurred small, then enlarged smoothly in two steps: quick, and without visible squares.
            $blur = imagecreatetruecolor(48, 25);
            self::cover($blur, $src);
            foreach ([[192, 100], [$W, $H]] as [$bw, $bh]) {
                for ($i = 0; $i < 4; $i++) {
                    imagefilter($blur, IMG_FILTER_GAUSSIAN_BLUR);
                }
                $blur = imagescale($blur, $bw, $bh, IMG_BILINEAR_FIXED) ?: throw new RuntimeException('imagescale failed');
            }
            $out = $blur;
            imagefilter($out, IMG_FILTER_BRIGHTNESS, -45);
            $scale = min($W / $w, $H / $h, 2);
        }
        [$dw, $dh] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
        imagecopyresampled($out, $src, intdiv($W - $dw, 2), intdiv($H - $dh, 2), 0, 0, $dw, $dh, $w, $h);
        return self::jpeg($out);
    }

    /** Fills $out with the middle of $src. */
    private static function cover(GdImage $out, GdImage $src): void
    {
        [$W, $H, $w, $h] = [imagesx($out), imagesy($out), imagesx($src), imagesy($src)];
        $scale = max($W / $w, $H / $h);
        [$cw, $ch] = [min($w, max(1, (int) round($W / $scale))), min($h, max(1, (int) round($H / $scale)))];
        imagecopyresampled($out, $src, 0, 0, intdiv($w - $cw, 2), intdiv($h - $ch, 2), $W, $H, $cw, $ch);
    }

    /** Average lightness (0 to 1) of the visible part of a picture with a transparent background, null for the others. */
    private static function logoLightness(GdImage $img): ?float
    {
        [$w, $h] = [imagesx($img), imagesy($img)];
        [$n, $clear, $sum, $weight] = [0, 0, 0.0, 0.0];
        for ($y = 0; $y < 60; $y++) {
            for ($x = 0; $x < 60; $x++) {
                $c = imagecolorat($img, intdiv($x * $w, 60), intdiv($y * $h, 60));
                $opacity = 1 - (($c >> 24) & 0x7f) / 127;
                $n++;
                $clear += $opacity < 0.2 ? 1 : 0;
                $sum += $opacity * (0.299 * (($c >> 16) & 255) + 0.587 * (($c >> 8) & 255) + 0.114 * ($c & 255)) / 255;
                $weight += $opacity;
            }
        }
        return $clear / $n < 0.05 ? null : ($weight > 0 ? $sum / $weight : 0.0);
    }

    private static function jpeg(GdImage $img): string
    {
        imageinterlace($img, true);
        ob_start();
        imagejpeg($img, null, 82);
        return (string) ob_get_clean();
    }
}
