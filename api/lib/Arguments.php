<?php
declare(strict_types=1);

/**
 * The published conversations as plain pages of text: /arguments (all of them) and /arguments/{slug} (one of them, every
 * step with every answer). A conversation plays in the browser, so search engines and AI apps can't read it; they can
 * read these pages, which are written from the same script at each visit and need no upkeep.
 *
 * Left out: pictures, the first step (the visitor's opinion), the closing question, and what is only said to visitors
 * who pretend to disagree.
 */
final class Arguments
{
    /** The address of the text of a conversation. */
    public static function pageOf(string $slug): string
    {
        return "/arguments/$slug";
    }

    /**
     * The steps that carry the argument, by part of the conversation, in the order of the script.
     * @return array{sections: list<array{label: string, steps: list<array>}>, more: list<array>}
     */
    public static function outline(array $config): array
    {
        $nodes = array_values(array_filter(self::list($config['nodes'] ?? null), static fn(mixed $n): bool => is_array($n) && is_string($n['id'] ?? null)));
        $ends = array_column(array_filter($nodes, static fn(array $n): bool => !empty($n['end'])), 'id');
        $kept = [];
        foreach ($nodes as $n) {
            $next = array_column(self::list($n['choices'] ?? null), 'next');
            $closing = $next && !array_diff($next, $ends); // « Votre avis a-t-il changé ? »
            if ($n['id'] !== ($config['start'] ?? null) && !in_array($n['id'], $ends, true) && !$closing) {
                $kept[$n['id']] = self::label($n);
            }
        }
        $sections = [];
        foreach ($nodes as $n) {
            if (!isset($kept[$n['id']])) {
                continue;
            }
            $stage = (string) ($n['stage'] ?? '');
            $sections[$stage]['steps'][] = [
                'id' => $n['id'],
                'label' => $kept[$n['id']],
                'say' => self::said($n['say'] ?? null),
                'ask' => is_string($n['ask'] ?? null) ? $n['ask'] : '',
                'answers' => self::answers($n, $kept),
            ];
        }
        foreach (self::list($config['stages'] ?? null) as $s) {
            if (isset($sections[$s['id'] ?? ''])) {
                $sections[$s['id']]['label'] = (string) ($s['label'] ?? '');
            }
        }
        $more = [];
        foreach ($nodes as $n) {
            if (!empty($n['end'])) {
                array_push($more, ...self::said($n['say'] ?? null));
            }
        }
        return ['sections' => array_map(static fn(array $s): array => $s + ['label' => ''], array_values($sections)), 'more' => $more];
    }

    /** The subjects of a conversation: the names of its steps. */
    public static function topics(array $config): array
    {
        return array_map(
            static fn(array $s): array => ['id' => $s['id'], 'label' => $s['label']],
            array_merge([], ...array_column(self::outline($config)['sections'], 'steps'))
        );
    }

    /**
     * The words a conversation uses most, without accents, with their number of uses: « Demandez à votre IA » compares them
     * with the visitor's question to choose which texts to point to (web/src/lib/ask.js).
     * @return array<string, int>
     */
    public static function words(array $config, int $max = 200): array
    {
        $text = '';
        foreach (self::outline($config)['sections'] as $section) {
            foreach ($section['steps'] as $s) {
                $text .= " {$s['label']} {$s['ask']}";
                foreach ([...$s['say'], ...array_merge([], ...array_column($s['answers'], 'reply'))] as $b) {
                    $text .= ' ' . ($b['text'] ?? '') . ' ' . ($b['quote'] ?? '');
                }
                $text .= ' ' . implode(' ', array_column($s['answers'], 'label'));
            }
        }
        $text = strtolower(Util::ascii(preg_replace('#\]\([^)\s]*\)#', ' ', $text) ?? ''));
        preg_match_all('/[a-z]{4,}/', $text, $m);
        $counts = array_filter(array_count_values($m[0]), static fn(int $n): bool => $n > 1);
        arsort($counts);
        return array_slice($counts, 0, $max, true);
    }

    /** The answers of a step, each with its reply and the step it leads to (null when that step is left out). */
    private static function answers(array $node, array $kept): array
    {
        $choices = self::list($node['choices'] ?? null);
        // Some answers come in two versions, for visitors who pretend to disagree and for the others: keep the second one.
        $variables = [];
        foreach ($choices as $c) {
            foreach (self::list($c['if'] ?? null) as $if) {
                if (isset($if['var']) && !empty($if['not'])) {
                    $variables[] = $if['var'];
                }
            }
        }
        $out = [];
        foreach ($choices as $c) {
            foreach (self::list($c['if'] ?? null) as $if) {
                if (isset($if['var']) && empty($if['not']) && in_array($if['var'], $variables, true)) {
                    continue 2;
                }
            }
            $reply = self::said($c['reply'] ?? null);
            $next = isset($kept[$c['next'] ?? '']) ? ['id' => $c['next'], 'label' => $kept[$c['next']]] : null;
            if ($reply || $next) {
                $out[] = ['label' => (string) ($c['label'] ?? ''), 'reply' => $reply, 'next' => $next];
            }
        }
        return $out;
    }

    /** Texts and quotes, without pictures nor what depends on an earlier answer. */
    private static function said(mixed $blocks): array
    {
        return array_values(array_filter(self::list($blocks), static function (mixed $b): bool {
            foreach (self::list($b['if'] ?? null) as $if) {
                if (isset($if['var']) && empty($if['not'])) {
                    return false;
                }
            }
            return is_string($b['text'] ?? null) || is_string($b['quote'] ?? null);
        }));
    }

    /** « Les objections (carrefour) » → « Les objections »: the name is for the editor. */
    private static function label(array $node): string
    {
        return trim(preg_replace('/\s*\((carrefour|hub|crossroads)\)\s*$/iu', '', (string) ($node['label'] ?? $node['id'])) ?? '');
    }

    private static function list(mixed $v): array
    {
        return is_array($v) ? $v : [];
    }

    // ---- HTML: the same little Markdown and typography as conversation.js ----

    public static function blocks(array $blocks, bool $en): string
    {
        $out = '';
        foreach ($blocks as $b) {
            if (is_string($b['quote'] ?? null)) {
                $by = is_string($b['by'] ?? null) && $b['by'] !== '' ? '<figcaption>— ' . self::html($b['by'], $en) . '</figcaption>' : '';
                $out .= '<figure class="quote"><blockquote>' . self::paragraphs($b['quote'], $en) . "</blockquote>$by</figure>\n";
            } else {
                $out .= self::paragraphs($b['text'], $en) . "\n";
            }
        }
        return $out;
    }

    private static function paragraphs(string $text, bool $en): string
    {
        return implode('', array_map(static fn(string $p): string => '<p>' . self::html(trim($p), $en) . '</p>', preg_split('/\n\s*\n/', $text) ?: []));
    }

    /** One line of text: [links](https://…), **bold**, *italics*. */
    public static function html(string $text, bool $en = false): string
    {
        $text = preg_replace('/\{\{\w+\}\}/', '…', $text) ?? '';
        $out = '';
        $last = 0;
        preg_match_all('/\[([^\]\n]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/', $text, $links, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
        foreach ($links as $m) {
            $out .= self::inline(substr($text, $last, $m[0][1] - $last), $en);
            // Only web addresses and pages of this site: never javascript: or data:.
            $href = preg_match('#^(https?:)?//|^mailto:#i', $m[2][0]) || !preg_match('/^[a-z][a-z0-9+.-]*:/i', $m[2][0]) ? $m[2][0] : '';
            $label = self::inline($m[1][0], $en);
            $out .= $href === '' ? $label : '<a href="' . htmlspecialchars($href, ENT_QUOTES) . "\">$label</a>";
            $last = $m[0][1] + strlen($m[0][0]);
        }
        return $out . self::inline(substr($text, $last), $en);
    }

    private static function inline(string $s, bool $en): string
    {
        $rules = $en ? [
            '/"([^"\n]*)"/u' => '“$1”',
            '/(^|[\s(“])\'(?=\S)/u' => '$1‘',
            '/\'/u' => '’',
            '/\.\.\./u' => '…',
        ] : [
            '/"([^"\n]*)"/u' => '« $1 »',
            '/\'/u' => '’',
            '/\.\.\./u' => '…',
            '/«[ \x{a0}]*/u' => "«\u{a0}",
            '/[ \x{a0}]*»/u' => "\u{a0}»",
            '/^[ \x{a0}]+([?!;])/u' => "\u{202f}\$1",
            '/([^\s\x{a0}\x{202f}(«])[ \x{a0}]*([?!;]+)/u' => "\$1\u{202f}\$2",
            '/([^\s\x{a0}\x{202f}])[ ]*:(?=\s|$)/u' => "\$1\u{a0}:",
        ];
        $h = htmlspecialchars(preg_replace(array_keys($rules), array_values($rules), $s) ?? $s, ENT_QUOTES);
        return nl2br(preg_replace([
            '/\*\*([^*\n]+)\*\*/u',
            '/(^|[^\p{L}\p{N}*])\*([^*\n]+)\*(?![\p{L}\p{N}*])/u',
            '/(^|[^\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/u',
        ], ['<strong>$1</strong>', '$1<em>$2</em>', '$1<em>$2</em>'], $h) ?? $h, false);
    }
}
