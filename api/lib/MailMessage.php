<?php
declare(strict_types=1);

/** An email received by the site: its headers, and its text without the message it answers. */
final class MailMessage
{
    /** What is read of a message. The text comes first; attachments are not kept. */
    public const MAX_BYTES = 1024 * 1024;
    private const MAX_TEXT = 50000;

    /** Header fields, by lowercase name (the first one when repeated). @return array<string, string> */
    public static function headers(string $head): array
    {
        $headers = [];
        foreach (preg_split('/\r?\n/', preg_replace('/\r?\n[ \t]+/', ' ', $head) ?? '') ?: [] as $line) {
            if (preg_match('/^([\w-]+)\s*:\s*(.*)$/s', $line, $m)) {
                $headers[strtolower($m[1])] ??= trim($m[2]);
            }
        }
        return $headers;
    }

    /** The address in a From field: "Name <a@b.fr>" or "a@b.fr". */
    public static function address(string $from): string
    {
        $address = preg_match('/<([^<>\s]+@[^<>\s]+)>\s*$/', $from, $m) ? $m[1] : trim($from);
        return mb_strtolower(filter_var($address, FILTER_VALIDATE_EMAIL) ?: '');
    }

    /** The ids of the messages this one answers. @return string[] without the angle brackets */
    public static function answeredIds(array $headers): array
    {
        preg_match_all('/<([^<>\s]+)>/', ($headers['in-reply-to'] ?? '') . ' ' . ($headers['references'] ?? ''), $m);
        return array_values(array_unique($m[1]));
    }

    /** Out-of-office answers, delivery failures and mailing lists: nobody wrote them to us. */
    public static function isAutomatic(array $headers): bool
    {
        return strtolower($headers['auto-submitted'] ?? 'no') !== 'no'
            || isset($headers['x-autoreply']) || isset($headers['x-autorespond']) || isset($headers['list-id'])
            || preg_match('/^(bulk|junk|list|auto_reply)$/i', $headers['precedence'] ?? '') === 1
            || preg_match('/^(mailer-daemon|postmaster)@/', self::address($headers['from'] ?? '')) === 1;
    }

    /** The whole text of a message, attachments named at the end. */
    public static function text(string $raw): string
    {
        [$plain, $html, $files] = self::part($raw, 0);
        $text = trim($plain) !== '' ? $plain : self::fromHtml($html);
        $text = str_replace(["\r\n", "\r", "\u{a0}"], ["\n", "\n", ' '], $text);
        $text = preg_replace('/[^\P{Cc}\n\t]+/u', '', $text) ?? $text;
        $text = trim(preg_replace(['/[ \t]+$/m', '/\n{3,}/'], ['', "\n\n"], $text) ?? $text);
        if ($files) {
            $text = trim("$text\n\n" . (count($files) > 1 ? 'Pièces jointes' : 'Pièce jointe') . ' (à ouvrir dans la boîte aux lettres) : ' . implode(', ', $files));
        }
        return mb_strlen($text) > self::MAX_TEXT ? mb_substr($text, 0, self::MAX_TEXT) . '…' : $text;
    }

    /**
     * The answer alone, without our message quoted by the mail program. The text is only cut where our own
     * message is recognised (it always holds $ours): something the person quotes themself is kept.
     */
    public static function withoutQuote(string $text, string $ours): string
    {
        $lines = explode("\n", $text);
        $count = count($lines);
        for ($i = 0; $i < $count; $i++) {
            $after = self::quoteStart($lines, $i);
            if ($after === null) {
                continue;
            }
            $rest = array_slice($lines, $after);
            $quoted = [];
            foreach ($rest as $l) {
                if (trim($l) !== '' && !str_starts_with($l, '>')) {
                    break;
                }
                $quoted[] = $l;
            }
            // Quoted with ">": the person may have written under or between the quoted lines.
            $marked = trim(implode('', $quoted)) !== '';
            $source = [...array_slice($lines, $i, $after - $i), ...($marked ? $quoted : $rest)];
            if (!str_contains(implode("\n", $source), $ours)) {
                continue;
            }
            $kept = $marked ? array_filter($rest, static fn(string $l): bool => !str_starts_with($l, '>')) : [];
            $answer = trim(preg_replace('/\n{3,}/', "\n\n", implode("\n", [...array_slice($lines, 0, $i), ...$kept])) ?? '');
            return $answer !== '' ? self::unwrap($answer) : $text;
        }
        return self::unwrap($text);
    }

    /** If the message being answered starts on line $i, the line after its introduction. */
    private static function quoteStart(array $lines, int $i): ?int
    {
        $line = trim($lines[$i], " \t*");
        // "Le mar. 29 déc. 2026 à 21:05, X <x@y.fr> a écrit :", often cut over two or three lines.
        if (preg_match('/^(Le|On)\s/u', $line)) {
            $intro = '';
            for ($n = $i; $n < min($i + 4, count($lines)); $n++) {
                $intro = trim("$intro " . trim($lines[$n]));
                if (preg_match('/\d.*(a écrit|wrote)\s*:$/u', $intro)) {
                    return $n + 1;
                }
            }
        }
        // "-----Message d'origine-----"
        if (preg_match('/^-{2,}\s*(message d.origine|message original|original message|message transféré|forwarded message)\s*-{2,}$/iu', $line)) {
            return $i + 1;
        }
        // Outlook: "De : X", then "Envoyé : …", "À : …", "Objet : …"
        if (preg_match('/^(De|From)\*?\s*:/u', $line)
            && preg_match('/^\W*(Envoyé|Date|Sent|À|To|Objet|Subject)\W*:/mu', implode("\n", array_slice($lines, $i + 1, 4)))) {
            return $i + 1;
        }
        return str_starts_with($line, '>') ? $i : null;
    }

    /** Puts back together the paragraphs that a mail program cut at some 75 characters. */
    private static function unwrap(string $text): string
    {
        $out = '';
        $previous = null;
        foreach (explode("\n", $text) as $line) {
            $word = strtok($line, ' ') ?: '';
            $length = $previous === null ? 0 : mb_strlen($previous);
            // The next word would not have fitted: the line was cut by the program, not by the person.
            $cut = $length >= 55 && $length <= 80 && $length + 1 + mb_strlen($word) > 72 && preg_match('/^[\p{L}\p{N}«"(\'’]/u', $line);
            $out .= $previous === null ? $line : ($cut ? ' ' : "\n") . $line;
            $previous = $line;
        }
        return $out;
    }

    /** @return array{0: string, 1: string, 2: string[]} plain text, HTML, names of the attachments */
    private static function part(string $raw, int $depth): array
    {
        [$head, $body] = preg_split('/\r?\n\r?\n/', $raw, 2) + ['', ''];
        // A part without headers starts with an empty line.
        if (preg_match('/^\r?\n/', $raw)) {
            [$head, $body] = ['', ltrim($raw, "\r\n")];
        }
        $headers = self::headers($head);
        $type = strtolower(trim(strtok($headers['content-type'] ?? 'text/plain', ';') ?: ''));
        $disposition = $headers['content-disposition'] ?? '';
        $name = self::parameter($disposition, 'filename') ?? self::parameter($headers['content-type'] ?? '', 'name');

        if (str_starts_with($type, 'multipart/') && $depth < 8) {
            $boundary = self::parameter($headers['content-type'], 'boundary');
            if ($boundary === null || $boundary === '') {
                return ['', '', []];
            }
            $parts = preg_split('/(?:^|\r?\n)--' . preg_quote($boundary, '/') . '(?:--)?[ \t]*(?:\r?\n|$)/', $body) ?: [];
            array_shift($parts); // what comes before the first part
            [$plain, $html, $files] = [[], [], []];
            foreach ($parts as $part) {
                [$p, $h, $f] = self::part($part, $depth + 1);
                $plain[] = $p;
                $html[] = $h;
                array_push($files, ...$f);
            }
            $join = static fn(array $texts): string => implode("\n\n", array_filter($texts, static fn(string $t): bool => trim($t) !== ''));
            return [$join($plain), $join($html), $files];
        }
        if (preg_match('/^attachment/i', $disposition) || !in_array($type, ['text/plain', 'text/html'], true)) {
            return ['', '', preg_match('/^attachment/i', $disposition) && $name ? [self::decodeWords($name)] : []];
        }

        $body = match (strtolower($headers['content-transfer-encoding'] ?? '')) {
            'base64' => (string) base64_decode($body),
            'quoted-printable' => quoted_printable_decode($body),
            default => $body,
        };
        $text = self::toUtf8($body, self::parameter($headers['content-type'] ?? '', 'charset') ?? 'utf-8');
        if ($type === 'text/html') {
            return ['', $text, []];
        }
        // format=flowed: a line that ends with a space goes on with the next one.
        if (strtolower(self::parameter($headers['content-type'] ?? '', 'format') ?? '') === 'flowed') {
            $delsp = strtolower(self::parameter($headers['content-type'], 'delsp') ?? '') === 'yes';
            $text = preg_replace('/^-- \r?\n/m', "--\n", $text) ?? $text;
            $text = preg_replace('/(?<=\S) \r?\n(?=[^>\s])/', $delsp ? '' : ' ', $text) ?? $text;
        }
        return [$text, '', []];
    }

    /** A parameter of a header field: boundary, charset, filename (also filename*=UTF-8''…). */
    private static function parameter(string $field, string $name): ?string
    {
        if (preg_match('/;\s*' . $name . '\*=([\w-]*)\'[^\']*\'([^;\s]+)/i', $field, $m)) {
            return self::toUtf8(rawurldecode($m[2]), $m[1] ?: 'utf-8');
        }
        if (preg_match('/;\s*' . $name . '\s*=\s*(?:"((?:[^"\\\\]|\\\\.)*)"|([^;\s]+))/i', $field, $m)) {
            return ($m[2] ?? '') !== '' ? $m[2] : stripslashes($m[1]);
        }
        return null;
    }

    private static function decodeWords(string $value): string
    {
        return self::toUtf8((string) (@iconv_mime_decode($value, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8') ?: $value), 'utf-8');
    }

    private static function toUtf8(string $text, string $charset): string
    {
        $charset = strtolower($charset);
        if (in_array($charset, ['utf-8', 'utf8', 'us-ascii', 'ascii'], true) && mb_check_encoding($text, 'UTF-8')) {
            return $text;
        }
        // Mail programs often say ISO-8859-1 for Windows-1252, which has the same letters and more signs.
        $from = in_array($charset, ['iso-8859-1', 'latin1', 'utf-8', 'utf8', 'us-ascii', 'ascii'], true) ? 'windows-1252' : $charset;
        return mb_scrub((string) (@iconv($from, 'UTF-8//IGNORE', $text) ?: $text), 'UTF-8');
    }

    private static function fromHtml(string $html): string
    {
        $html = preg_replace(['/<(style|script|head|title)\b.*?<\/\1>/is', '/<!--.*?-->/s', '/\s+/'], ['', '', ' '], $html) ?? '';
        $html = preg_replace(['/<li\b[^>]*>/i', '/<br\b[^>]*>\s?/i', '/<\/(p|h[1-6]|blockquote|ul|ol|table)>\s?/i', '/<\/(div|li|tr)>\s?/i'], ['- ', "\n", "\n\n", "\n"], $html) ?? '';
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return preg_replace('/^[ \t]+/m', '', $text) ?? $text;
    }
}
