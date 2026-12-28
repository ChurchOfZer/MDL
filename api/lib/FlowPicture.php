<?php
declare(strict_types=1);

/**
 * The picture of a conversation on social networks (1200 x 630): the top of its page, that is the line above the title,
 * the title and the introduction. It is drawn from the script, in uploads/partage/, when the page is first asked for,
 * and again after each change in Gestion › Conversations. Only for published conversations: a draft shows the general one.
 *
 * The letters of the title come from assets/title-letters.png (see web/title-letters.mjs), because GD cannot read the
 * font of the site; the rest is written with assets/ibm-plex-sans-*.woff.
 */
final class FlowPicture
{
    public const WIDTH = 1200;
    public const HEIGHT = 630;
    private const GENERAL = 'partage/conversations.jpg';
    private const LEFT = 72;
    private const TEXT = self::WIDTH - 2 * self::LEFT;
    private const TOP = 52;
    private const BOTTOM = self::HEIGHT - 122; // the texts stay above the address of the site and the logo
    private const SPACING = -0.025; // between the letters of the title, as a part of their size
    private const TITLE_LEADING = 1.04;
    private const LEAD_LEADING = 1.36;
    private const BACKGROUND = [20, 25, 29];
    private const FLAME = [[238, 65, 39], [246, 145, 30], [255, 222, 0]];

    private static ?array $font = null;
    private static ?GdImage $letters = null;

    /** The address of the picture of a flow. The general one for a draft, or if the drawing fails. */
    public static function url(array $flow): string
    {
        if (!$flow['published']) {
            return Util::url('/' . self::GENERAL);
        }
        try {
            $path = self::pathFor($flow['slug']);
            $file = Uploads::path(Uploads::url($path));
            // Drawn again when the script, or the way of drawing, is newer than the picture.
            if ($file === null || filemtime($file) < max((int) strtotime($flow['updated_at'] . ' UTC') + 1, (int) filemtime(__FILE__))) {
                Uploads::replace($path, self::draw(json_decode($flow['config'], true)));
                $file = Uploads::dir() . "/$path";
                clearstatcache(true, $file);
            }
            // Networks keep a picture by its address: a new address after each change.
            return Util::url('/' . Uploads::url($path)) . '?v=' . substr(sha1_file($file), 0, 10);
        } catch (Throwable $e) {
            Log::error($e);
            return Util::url('/' . self::GENERAL);
        }
    }

    public static function forget(string $slug): void
    {
        Uploads::delete(Uploads::url(self::pathFor($slug)));
    }

    private static function pathFor(string $slug): string
    {
        return "partage/conversation-$slug.jpg";
    }

    /** The JPEG, from a script. */
    public static function draw(array $config): string
    {
        $meta = is_array($config['meta'] ?? null) ? $config['meta'] : [];
        $text = static fn(string $key): string => is_string($meta[$key] ?? null) ? $meta[$key] : '';
        $eyebrow = mb_strtoupper(self::typography(self::plain($text('eyebrow'))));
        $lead = self::typography(self::plain($text('lead')));
        $words = self::titleWords($text('title') !== '' ? $text('title') : 'Conversation');

        $img = imagecreatetruecolor(self::WIDTH, self::HEIGHT);
        imagefill($img, 0, 0, imagecolorallocate($img, ...self::BACKGROUND));
        $grey = imagecolorallocate($img, 152, 166, 178);
        $soft = imagecolorallocate($img, 201, 210, 218);

        // The largest letters with which everything fits.
        $eyebrowSize = 25;
        while ($eyebrowSize > 15 && self::width($eyebrow, $eyebrowSize, 600, 0.07) > self::TEXT) {
            $eyebrowSize--;
        }
        $fit = null;
        foreach ([[112, 38], [104, 37], [96, 36], [90, 36], [84, 35], [78, 34], [72, 33], [66, 32], [60, 30], [54, 28], [48, 26], [42, 23]] as [$titleSize, $leadSize]) {
            $title = self::balanced($words, $titleSize);
            $lines = $lead === '' ? [] : self::wrap($lead, $leadSize, 400);
            $height = ($eyebrow === '' ? 0 : $eyebrowSize + 24) + count($title) * $titleSize * self::TITLE_LEADING + 22 + count($lines) * $leadSize * self::LEAD_LEADING;
            $fit = [$titleSize, $leadSize, $title, $lines, $height];
            $wide = max(array_map(static fn(array $line): float => self::titleWidth($line, $titleSize), $title));
            if ($height <= self::BOTTOM - self::TOP && $wide <= self::TEXT) {
                break;
            }
        }
        [$titleSize, $leadSize, $title, $lines, $height] = $fit;
        $y = self::TOP + max(0, (self::BOTTOM - self::TOP - $height) / 2);

        if ($eyebrow !== '') {
            self::write($img, $eyebrow, self::LEFT, $y + $eyebrowSize * 0.86, $eyebrowSize, 600, $grey, 0.07);
            $y += $eyebrowSize + 24;
        }
        self::writeTitle($img, $title, $titleSize, $y);
        $y += count($title) * $titleSize * self::TITLE_LEADING + 22;
        foreach ($lines as $line) {
            self::write($img, $line, self::LEFT, $y + $leadSize, $leadSize, 400, $soft);
            $y += $leadSize * self::LEAD_LEADING;
        }

        // At the bottom: the address of the site, its logo and the coloured line.
        self::write($img, 'libertarien.net', self::LEFT, self::HEIGHT - 48, 27, 600, $grey);
        [$lx, $ly, $ls] = self::font()['logo'];
        imagecopyresampled($img, self::letters(), self::WIDTH - self::LEFT - 92, self::HEIGHT - 114, $lx, $ly, 96, 96, $ls, $ls);
        for ($x = 0; $x < self::WIDTH; $x++) {
            imageline($img, $x, self::HEIGHT - 12, $x, self::HEIGHT - 1, imagecolorallocate($img, ...self::flame($x / self::WIDTH, 0.5)));
        }
        return Images::jpeg($img);
    }

    // ---- Texts ------------------------------------------------------------------------

    private static function plain(string $s): string
    {
        $s = preg_replace('/\[([^\]]*)\]\([^)]*\)/u', '$1', $s) ?? $s; // links
        $s = str_replace(['**', '*', "\u{00AD}"], '', $s);
        return trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
    }

    /** As on the page (conversation.js): curly apostrophes, and signs that never start a line. */
    private static function typography(string $s): string
    {
        $s = str_replace(["'", '...'], ['’', '…'], $s);
        return preg_replace(['/ ([?!;:»])/u', '/« /u'], ["\u{00A0}$1", "«\u{00A0}"], $s) ?? $s;
    }

    /** @return string[] */
    private static function wrap(string $text, float $size, int $weight): array
    {
        $lines = [];
        $line = '';
        foreach (explode(' ', $text) as $word) {
            $longer = $line === '' ? $word : "$line $word";
            if ($line !== '' && self::width($longer, $size, $weight) > self::TEXT) {
                $lines[] = $line;
                $line = $word;
            } else {
                $line = $longer;
            }
        }
        $lines[] = $line;
        return $lines;
    }

    /** $spacing: extra space after each letter, as a part of the size. */
    private static function width(string $text, float $size, int $weight, float $spacing = 0): float
    {
        // Measured large, then reduced: GD rounds to whole pixels.
        $box = imagettfbbox(75, 0, self::sans($weight), $text);
        return ($box[2] - $box[0]) / 100 * $size + mb_strlen($text) * $spacing * $size;
    }

    private static function write(GdImage $img, string $text, float $x, float $y, float $size, int $weight, int $color, float $spacing = 0): void
    {
        if ($spacing <= 0) {
            imagettftext($img, $size * 0.75, 0, (int) round($x), (int) round($y), $color, self::sans($weight), $text);
            return;
        }
        $done = '';
        foreach (mb_str_split($text) as $letter) {
            $done .= $letter;
            $at = $x + self::advance($done, $letter, $size, $weight, $spacing);
            imagettftext($img, $size * 0.75, 0, (int) round($at), (int) round($y), $color, self::sans($weight), $letter);
        }
    }

    /** Where the last letter of $done starts, from the start of the text. */
    private static function advance(string $done, string $letter, float $size, int $weight, float $spacing): float
    {
        // A sign on each side, so that spaces count.
        $w = static fn(string $s): float => self::width("|$s|", $size, $weight);
        $before = mb_substr($done, 0, -1);
        return $w($before) - $w('') + mb_strlen($before) * $spacing * $size;
    }

    private static function sans(int $weight): string
    {
        return dirname(__DIR__) . "/assets/ibm-plex-sans-latin-$weight-normal.woff";
    }

    // ---- Title --------------------------------------------------------------------------

    /**
     * The words of the title, each a list of [letter, whether it is coloured]: the part between asterisks is.
     * @return array<int, array<int, array{0: string, 1: bool}>>
     */
    private static function titleWords(string $title): array
    {
        $title = str_replace(['**', "\u{00AD}"], ['*', ''], trim(preg_replace('/\s+/u', ' ', $title) ?? $title));
        $title = preg_replace('/ (\*?[?!;:»])/u', "\u{00A0}$1", $title) ?? $title;
        $title = str_replace(["'", '« '], ['’', "«\u{00A0}"], $title);
        $words = [[]];
        $on = false;
        foreach (mb_str_split($title) as $letter) {
            if ($letter === '*') {
                $on = !$on;
            } elseif ($letter === ' ') {
                $words[] = [];
            } else {
                $words[count($words) - 1][] = [$letter === "\u{00A0}" ? ' ' : $letter, $on];
            }
        }
        return array_values(array_filter($words));
    }

    /** The title cut in as few lines as possible, of similar lengths. @return array<int, array> lines of [letter, coloured] */
    private static function balanced(array $words, float $size): array
    {
        $cut = static function (float $max) use ($words, $size): array {
            $lines = [];
            $line = [];
            foreach ($words as $word) {
                // The space takes the colour of the letter before it.
                $longer = $line ? [...$line, [' ', $line[count($line) - 1][1]], ...$word] : $word;
                if ($line && self::titleWidth($longer, $size) > $max) {
                    $lines[] = $line;
                    $line = $word;
                } else {
                    $line = $longer;
                }
            }
            $lines[] = $line;
            return $lines;
        };
        $best = $cut(self::TEXT);
        for ($max = self::TEXT - 30; $max > 200 && count($best) > 1; $max -= 30) {
            $lines = $cut($max);
            $wide = max(array_map(static fn(array $l): float => self::titleWidth($l, $size), $lines));
            if (count($lines) > count($best) || $wide > $max) {
                break;
            }
            $best = $lines;
        }
        return $best;
    }

    private static function titleWidth(array $line, float $size): float
    {
        $width = 0.0;
        foreach ($line as $i => [$letter]) {
            $width += self::step($letter, $line[$i + 1][0] ?? '');
        }
        return $width * $size;
    }

    /** From a letter to the next one, as a part of the size. */
    private static function step(string $letter, string $next): float
    {
        $font = self::font();
        return ($font['advance'][$letter] ?? $font['advance']['n']) + ($font['kern'][$letter . $next] ?? 0) + self::SPACING;
    }

    private static function writeTitle(GdImage $img, array $lines, float $size, float $y): void
    {
        // The gradient goes on from one line to the next, as on the page.
        $total = 0.0;
        foreach ($lines as $line) {
            foreach ($line as $i => [$letter, $on]) {
                $total += $on ? self::step($letter, $line[$i + 1][0] ?? '') * $size : 0;
            }
        }
        $done = 0.0;
        foreach ($lines as $line) {
            $x = (float) self::LEFT;
            $base = (int) round($y + $size * 0.86);
            foreach ($line as $i => [$letter, $on]) {
                $step = self::step($letter, $line[$i + 1][0] ?? '') * $size;
                self::letter($img, $letter, $x, $base, $size, $on ? static fn(float $at): array => self::flame(($done + $at - $x) / max(1, $total), 0.55) : null);
                $x += $step;
                $done += $on ? $step : 0;
            }
            $y += $size * self::TITLE_LEADING;
        }
    }

    /** Draws a letter that starts at $x on the line $base. $color gives the colour at a column; near white without it. */
    private static function letter(GdImage $img, string $letter, float $x, int $base, float $size, ?Closure $color): void
    {
        $font = self::font();
        $index = mb_strpos($font['letters'], $letter);
        if ($index === false) {
            if ($letter !== ' ') { // not in the font of the titles
                self::write($img, $letter, $x, $base, $size, 600, imagecolorallocate($img, 232, 237, 242));
            }
            return;
        }
        $scale = $size / $font['size'];
        [$cw, $ch] = $font['cell'];
        [$w, $h] = [(int) round($cw * $scale), (int) round($ch * $scale)];
        $small = imagecreatetruecolor($w, $h);
        imagecopyresampled($small, self::letters(), 0, 0, ($index % $font['columns']) * $cw, intdiv($index, $font['columns']) * $ch, $w, $h, $cw, $ch);
        $left = (int) round($x - $font['x'] * $scale);
        $top = (int) round($base - $font['base'] * $scale);
        for ($i = 0; $i < $w; $i++) {
            $px = $left + $i;
            if ($px < 0 || $px >= self::WIDTH) {
                continue;
            }
            $rgb = $color ? $color((float) $px) : [232, 237, 242];
            for ($j = 0; $j < $h; $j++) {
                $ink = imagecolorat($small, $i, $j) & 0xFF;
                $py = $top + $j;
                if ($ink < 3 || $py < 0 || $py >= self::HEIGHT) {
                    continue;
                }
                $under = imagecolorat($img, $px, $py);
                $mix = 0;
                foreach ([16, 8, 0] as $c => $shift) {
                    $was = ($under >> $shift) & 0xFF;
                    $mix |= (int) round($was + ($rgb[$c] - $was) * $ink / 255) << $shift;
                }
                imagesetpixel($img, $px, $py, $mix);
            }
        }
    }

    /** The colour of the flame at $at (0 to 1), its middle colour being at $middle. @return int[] */
    private static function flame(float $at, float $middle): array
    {
        $at = max(0.0, min(1.0, $at));
        [$from, $to, $part] = $at < $middle ? [self::FLAME[0], self::FLAME[1], $at / $middle] : [self::FLAME[1], self::FLAME[2], ($at - $middle) / (1 - $middle)];
        return array_map(static fn(int $a, int $b): int => (int) round($a + ($b - $a) * $part), $from, $to);
    }

    private static function font(): array
    {
        return self::$font ??= json_decode((string) file_get_contents(dirname(__DIR__) . '/assets/title-letters.json'), true, 16, JSON_THROW_ON_ERROR);
    }

    private static function letters(): GdImage
    {
        return self::$letters ??= imagecreatefrompng(dirname(__DIR__) . '/assets/title-letters.png');
    }
}
