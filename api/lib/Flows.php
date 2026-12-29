<?php
declare(strict_types=1);

/**
 * Conversation quizzes ("flows"), such as « Taxer, c'est voler ? ».
 * A flow is one JSON document: its parts, its steps, their answers and which step follows which answer
 * (the format is described in web/public/conversations/_page/flow-engine.js). The page reads it from
 * GET /api/flows/{slug}; Gestion › Conversations edits it. Every save is also kept in flow_revisions,
 * so an earlier version can be brought back.
 *
 * Its page is either the automatic one, /conversations/{slug} (see routes/flows.php and pages/conversation.php),
 * or a folder of its own on the server, like /TaxerVoler/. An automatic page can be a draft (published = 0):
 * then only administrators see it, and its script. A page of its own is always online: it plays the copy of the
 * script shipped with it when the API refuses, so taking the flow offline here would hide nothing.
 *
 * A conversation can have an English version: another flow, whose slug is the same with « -en » added. Each page then
 * links to the other (see twin()). With the same steps and answers, visitors keep their place when they change language.
 *
 * check() applies the same rules as flow-engine.js (the quiz page) and web/src/lib/flows.js (the editor):
 * change them together.
 */
final class Flows
{
    public const MAX_BYTES = 1_000_000;
    public const KEEP_REVISIONS = 200;
    public const SLUG = '/^[a-z0-9][a-z0-9-]{0,63}$/';
    private const ENGLISH = '-en';
    private const ID = '/^[a-z0-9][a-z0-9_-]{0,63}$/';

    /** The address of the automatic page of a flow. */
    public static function pageOf(string $slug): string
    {
        return "/conversations/$slug";
    }

    public static function hasOwnPage(array $f): bool
    {
        return $f['url'] !== self::pageOf($f['slug']);
    }

    /** 'en' for the English version of a conversation (its slug ends with « -en »), otherwise 'fr'. */
    public static function lang(string $slug): string
    {
        return str_ends_with($slug, self::ENGLISH) ? 'en' : 'fr';
    }

    /** The same conversation in the other language, if this visitor may see it. */
    public static function twin(string $slug): ?array
    {
        return self::visible(self::lang($slug) === 'en' ? substr($slug, 0, -strlen(self::ENGLISH)) : $slug . self::ENGLISH);
    }

    /** What this visitor may see: published flows, and drafts for administrators. */
    public static function visible(string $slug): ?array
    {
        $flow = self::find($slug);
        return $flow && ($flow['published'] || Auth::isAdmin()) ? $flow : null;
    }

    public static function find(string $slug): ?array
    {
        return Db::one('SELECT * FROM flows WHERE slug = ?', [$slug]);
    }

    /** For Gestion › Conversations: every flow, without its script. */
    public static function list(): array
    {
        return array_map(static function (array $f): array {
            $config = json_decode($f['config'], true);
            return [
                'slug' => $f['slug'],
                'title' => $f['title'],
                'url' => $f['url'],
                'own_page' => self::hasOwnPage($f),
                'published' => (bool) $f['published'],
                'steps' => is_array($config['nodes'] ?? null) ? count($config['nodes']) : 0,
                'updated_at' => Util::iso($f['updated_at']),
            ];
        }, Db::all('SELECT slug, title, url, published, config, updated_at FROM flows ORDER BY title'));
    }

    /**
     * For the page « Conversations »: what is online in this language, with a short presentation, and nothing about drafts.
     * $more: other fields to add, computed from the script.
     */
    public static function menu(string $lang = 'fr', ?callable $more = null): array
    {
        $rows = Db::all('SELECT slug, title, url, config, published_at, updated_at FROM flows WHERE published = 1 ORDER BY title');
        // A translation has the date of its original: the two pages show the conversations in the same order.
        $dates = array_column($rows, 'published_at', 'slug');
        return array_map(static function (array $f) use ($more, $lang, $dates): array {
            if ($lang === 'en') {
                $f['published_at'] = $dates[substr($f['slug'], 0, -strlen(self::ENGLISH))] ?? $f['published_at'];
            }
            $config = json_decode($f['config'], true);
            $config = is_array($config) ? $config : [];
            return ['slug' => $f['slug'], 'title' => $f['title'], 'url' => $f['url'], 'published_at' => Util::iso($f['published_at'] ?? $f['updated_at'])] + self::presentation($config) + ($more ? $more($config) : []);
        }, array_values(array_filter(
            $rows,
            static fn(array $f): bool => self::lang($f['slug']) === $lang
        )));
    }

    /**
     * The texts of a tile, taken from the home page of the script, so that a new conversation needs nothing more:
     * - summary: its introduction, without the sentence about the « aimable bot », which would be on every tile
     *   (kept when it is the only one);
     * - author: what follows the « · » in the line above the title, e.g. « D'après Hans-Hermann Hoppe »;
     * - duration: the label that gives a number of minutes, e.g. « Moins de 10 minutes ».
     * @return array{summary: string, author: string, duration: string}
     */
    public static function presentation(array $config): array
    {
        $meta = is_array($config['meta'] ?? null) ? $config['meta'] : [];
        $text = static fn(mixed $v): string => is_string($v) ? trim($v) : '';
        $sentences = preg_split('/(?<=[.?!…])\s+/u', $text($meta['lead'] ?? null), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $own = array_filter($sentences, static fn(string $s): bool => !preg_match('/^(Un aimable|A friendly) bot/iu', $s));
        $pills = array_filter(is_array($meta['pills'] ?? null) ? $meta['pills'] : [], static fn(mixed $p): bool => is_string($p) && preg_match('/minute/iu', $p) === 1);
        return [
            'summary' => Posts::excerpt(implode(' ', $own ?: $sentences), 300),
            'author' => trim(explode('·', $text($meta['eyebrow'] ?? null), 2)[1] ?? ''),
            'duration' => $text(array_values($pills)[0] ?? null),
        ];
    }

    /** What the quiz page needs. */
    public static function publicView(array $f): array
    {
        return [
            'slug' => $f['slug'],
            'title' => $f['title'],
            'config' => self::decode($f['config']),
            'updated_at' => Util::iso($f['updated_at']),
        ];
    }

    /** What the editor needs: also the page address and the latest version, to detect concurrent saves. */
    public static function adminView(array $f): array
    {
        return self::publicView($f) + [
            'url' => $f['url'],
            'own_page' => self::hasOwnPage($f),
            'published' => (bool) $f['published'],
            'revision' => (int) Db::val('SELECT MAX(id) FROM flow_revisions WHERE flow_id = ?', [(int) $f['id']]),
        ];
    }

    /** Saved versions, newest first, without their scripts. */
    public static function revisions(array $f): array
    {
        $rows = Db::all(
            'SELECT r.id, r.note, r.created_at, LENGTH(r.config) AS size, u.first_name, u.last_name, u.username
               FROM flow_revisions r LEFT JOIN users u ON u.id = r.author_id
              WHERE r.flow_id = ? ORDER BY r.id DESC',
            [(int) $f['id']]
        );
        return array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'note' => $r['note'] ?? '',
            'author' => $r['username'] !== null ? trim($r['first_name'] . ' ' . $r['last_name']) ?: $r['username'] : null,
            'size' => (int) $r['size'],
            'created_at' => Util::iso($r['created_at']),
        ], $rows);
    }

    public static function revision(array $f, int $id): ?array
    {
        $r = Db::one('SELECT id, note, config, created_at FROM flow_revisions WHERE flow_id = ? AND id = ?', [(int) $f['id'], $id]);
        return $r ? [
            'id' => (int) $r['id'],
            'note' => $r['note'] ?? '',
            'config' => self::decode($r['config']),
            'created_at' => Util::iso($r['created_at']),
        ] : null;
    }

    /**
     * Checks and saves a script, creating the flow when it does not exist yet, and keeps it as a new version.
     * $url is only needed for a page of its own; a new flow without one gets the automatic page.
     * $published only counts when the flow is created (see publish()).
     * $config is the decoded JSON with objects kept as objects (so an empty {} stays an object once saved).
     * @return array{0: array, 1: string[]} the saved flow row and the warnings
     */
    public static function save(string $slug, mixed $config, ?string $url, ?int $authorId, string $note = '', bool $published = true): array
    {
        if (!preg_match(self::SLUG, $slug)) {
            throw new HttpError(422, 'Identifiant de conversation invalide.');
        }
        $json = json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        if (strlen($json) > self::MAX_BYTES) {
            throw new HttpError(422, 'La conversation est trop longue (' . intdiv(self::MAX_BYTES, 1000) . ' ko au maximum).');
        }
        $assoc = json_decode($json, true);
        [$errors, $warnings] = self::check($assoc);
        if ($errors) {
            throw new HttpError(422, 'La conversation contient des erreurs : ' . $errors[0], ['config' => implode("\n", $errors)]);
        }
        $title = self::title($assoc);
        $existing = self::find($slug);
        if ($url !== null) {
            $url = trim($url);
            if ($url === '' || mb_strlen($url) > 300 || !preg_match('#^(/|https?://)[^\s<>"\']*$#', $url)) {
                throw new HttpError(422, 'Adresse de la page invalide.', ['url' => 'Indiquez une adresse comme /TaxerVoler/.']);
            }
            if (preg_match('#^/conversations(/|$)#', $url)) {
                if (rtrim($url, '/') !== self::pageOf($slug)) {
                    throw new HttpError(422, 'Adresse de la page invalide.', ['url' => 'La page automatique de cette conversation est ' . self::pageOf($slug) . '.']);
                }
                $url = self::pageOf($slug);
            }
        } elseif (!$existing) {
            $url = self::pageOf($slug);
        }
        $ownPage = $url !== null && $url !== self::pageOf($slug); // always online
        $published = $published || $ownPage;

        Db::tx(static function () use ($existing, $slug, $title, $url, $json, $authorId, $note, $published, $ownPage): void {
            $now = Util::now();
            if ($existing) {
                Db::update('flows', ['title' => $title, 'config' => $json, 'updated_at' => $now] + ($url !== null ? ['url' => $url] : []) + ($ownPage ? ['published' => 1, 'published_at' => $existing['published_at'] ?? $now] : []), 'id = ?', [(int) $existing['id']]);
                $id = (int) $existing['id'];
            } else {
                $id = Db::insert('flows', ['slug' => $slug, 'title' => $title, 'url' => $url, 'published' => $published ? 1 : 0, 'published_at' => $published ? $now : null, 'config' => $json, 'updated_at' => $now]);
            }
            Db::insert('flow_revisions', [
                'flow_id' => $id,
                'author_id' => $authorId,
                'note' => $note !== '' ? mb_substr($note, 0, 200) : null,
                'config' => $json,
                'created_at' => $now,
            ]);
            // Keep the most recent versions only.
            $cut = Db::val('SELECT id FROM flow_revisions WHERE flow_id = ? ORDER BY id DESC LIMIT 1 OFFSET ' . self::KEEP_REVISIONS, [$id]);
            if ($cut) {
                Db::exec('DELETE FROM flow_revisions WHERE flow_id = ? AND id <= ?', [$id, (int) $cut]);
            }
        });
        return [self::find($slug), $warnings];
    }

    /** Puts the automatic page of a flow online, or back to draft. The saved script does not change, and published_at stays the first time. */
    public static function publish(array $f, bool $published): void
    {
        if (!$published && self::hasOwnPage($f)) {
            throw HttpError::conflict('Cette conversation a sa propre page sur le serveur, qui reste en ligne.');
        }
        Db::update('flows', ['published' => $published ? 1 : 0] + ($published && !$f['published_at'] ? ['published_at' => Util::now()] : []), 'id = ?', [(int) $f['id']]);
    }

    /** Deletes a draft and its versions. */
    public static function delete(array $f): void
    {
        if ($f['published']) {
            throw HttpError::conflict('Repassez d\'abord la conversation en brouillon.');
        }
        Db::exec('DELETE FROM flows WHERE id = ?', [(int) $f['id']]);
        FlowPicture::forget($f['slug']);
    }

    /** A short plain text for search engines and shared links, from the introduction of the page. */
    public static function description(array $config): string
    {
        $lead = is_string($config['meta']['lead'] ?? null) ? $config['meta']['lead'] : '';
        return Posts::excerpt($lead, 200);
    }

    /** The plain title of a script: its meta.title without Markdown marks. */
    public static function title(array $config): string
    {
        $title = is_string($config['meta']['title'] ?? null) ? $config['meta']['title'] : '';
        $title = trim(preg_replace('/\s+/u', ' ', str_replace(['**', '*', '_'], '', $title)) ?? '');
        return mb_substr($title !== '' ? $title : 'Conversation', 0, 200);
    }

    /**
     * Errors make a script unusable (a missing step, a duplicate id…); warnings point to likely mistakes
     * (a step nobody can reach, a step with no way on).
     * @return array{0: string[], 1: string[]}
     */
    public static function check(mixed $config): array
    {
        $errors = [];
        $warnings = [];
        if (!is_array($config)) {
            return [['La configuration est vide.'], []];
        }
        $nodes = self::isList($config['nodes'] ?? null) ? $config['nodes'] : [];
        if (!$nodes) {
            $errors[] = 'Aucune étape.';
        }
        $ids = [];
        foreach ($nodes as $n) {
            $id = is_array($n) ? ($n['id'] ?? null) : null;
            if (!is_string($id) || !preg_match(self::ID, $id)) {
                $errors[] = 'Identifiant d\'étape invalide : ' . json_encode($id, JSON_UNESCAPED_UNICODE) . '.';
                continue;
            }
            if (isset($ids[$id])) {
                $errors[] = "L'identifiant « $id » est utilisé deux fois.";
            }
            $ids[$id] = true;
        }
        $stageIds = [];
        foreach (self::isList($config['stages'] ?? null) ? $config['stages'] : [] as $s) {
            if (is_array($s) && is_string($s['id'] ?? null)) {
                $stageIds[$s['id']] = true;
            }
        }
        $start = $config['start'] ?? null;
        if (!is_string($start) || !isset($ids[$start])) {
            $errors[] = 'L\'étape de départ « ' . self::show($start) . ' » n\'existe pas.';
        }
        $ref = static function (string $where, mixed $id) use (&$errors, $ids): void {
            if (!is_string($id) || !isset($ids[$id])) {
                $errors[] = "$where : l'étape « " . self::show($id) . ' » n\'existe pas.';
            }
        };
        $conds = static function (string $where, array $holder, string $key) use (&$errors, $ref): void {
            if (!array_key_exists($key, $holder)) {
                return;
            }
            $list = $holder[$key];
            if (!self::isList($list)) {
                $errors[] = "$where : conditions invalides.";
                return;
            }
            foreach ($list as $c) {
                if (is_array($c) && is_string($c['var'] ?? null) && $c['var'] !== '') {
                    continue;
                }
                if (is_array($c) && is_string($c['visits'] ?? null)) {
                    $ref($where, $c['visits']);
                    continue;
                }
                $errors[] = "$where : condition invalide.";
            }
        };
        $blocks = static function (string $where, array $holder, string $key) use (&$errors, $conds): void {
            if (!array_key_exists($key, $holder)) {
                return;
            }
            $list = $holder[$key];
            if (!self::isList($list)) {
                $errors[] = "$where : texte invalide.";
                return;
            }
            foreach ($list as $i => $b) {
                $n = $i + 1;
                if (!is_array($b) || (!is_string($b['text'] ?? null) && !is_string($b['quote'] ?? null) && !is_string($b['image'] ?? null))) {
                    $errors[] = "$where, bloc $n : bloc vide ou invalide.";
                } else {
                    $conds("$where, bloc $n", $b, 'if');
                }
            }
        };

        foreach ($nodes as $n) {
            if (!is_array($n) || !is_string($n['id'] ?? null)) {
                continue;
            }
            $at = 'Étape « ' . $n['id'] . ' »';
            if (!empty($n['stage']) && !isset($stageIds[$n['stage']])) {
                $warnings[] = "$at : la partie « " . self::show($n['stage']) . ' » n\'existe pas.';
            }
            $blocks($at, $n, 'say');
            $blocks("$at (visites suivantes)", $n, 'sayAgain');
            if (array_key_exists('next', $n)) {
                $ref("$at, étape suivante", $n['next']);
            }
            foreach (self::isList($n['redirects'] ?? null) ? $n['redirects'] : [] as $r) {
                $r = is_array($r) ? $r : [];
                $ref("$at, renvoi", $r['go'] ?? null);
                $conds("$at, renvoi", $r, 'if');
            }
            $choiceIds = [];
            $choices = self::isList($n['choices'] ?? null) ? $n['choices'] : [];
            foreach ($choices as $c) {
                if (!is_array($c) || !is_string($c['id'] ?? null) || $c['id'] === '') {
                    $errors[] = "$at : une réponse n'a pas d'identifiant.";
                    continue;
                }
                $cat = "$at, réponse « {$c['id']} »";
                if (isset($choiceIds[$c['id']])) {
                    $errors[] = "$at : la réponse « {$c['id']} » existe deux fois.";
                }
                $choiceIds[$c['id']] = true;
                if (trim(is_scalar($c['label'] ?? null) ? (string) $c['label'] : '') === '') {
                    $errors[] = "$cat : texte manquant.";
                }
                $ref($cat, $c['next'] ?? null);
                $conds($cat, $c, 'if');
                $blocks($cat, $c, 'reply');
            }
            if (empty($n['end']) && !$choices && !array_key_exists('next', $n)) {
                $warnings[] = "$at : aucune réponse ni étape suivante, la conversation s'y arrête sans fin prévue.";
            }
        }
        if (!array_filter($nodes, static fn($n): bool => is_array($n) && !empty($n['end']))) {
            $errors[] = 'Aucune étape de fin.';
        }
        if (!$errors) {
            // Reachability, ignoring conditions.
            $byId = [];
            foreach ($nodes as $n) {
                $byId[$n['id']] = $n;
            }
            $seen = [$start => true];
            $queue = [$start];
            while ($queue) {
                $n = $byId[array_shift($queue)];
                $out = array_merge(
                    array_map(static fn(array $c) => $c['next'] ?? null, self::isList($n['choices'] ?? null) ? $n['choices'] : []),
                    [$n['next'] ?? null],
                    array_map(static fn(array $r) => $r['go'] ?? null, self::isList($n['redirects'] ?? null) ? $n['redirects'] : [])
                );
                foreach ($out as $id) {
                    if (is_string($id) && $id !== '' && !isset($seen[$id])) {
                        $seen[$id] = true;
                        $queue[] = $id;
                    }
                }
            }
            foreach ($nodes as $n) {
                if (!isset($seen[$n['id']])) {
                    $warnings[] = "Étape « {$n['id']} » : aucune réponse n'y mène.";
                }
            }
        }
        return [$errors, $warnings];
    }

    /** A stored script, with its JSON objects kept as objects when sent back. */
    private static function decode(string $json): mixed
    {
        return json_decode($json, false, 512, JSON_THROW_ON_ERROR);
    }

    private static function isList(mixed $v): bool
    {
        return is_array($v) && array_is_list($v);
    }

    private static function show(mixed $v): string
    {
        return is_scalar($v) ? (string) $v : (string) json_encode($v, JSON_UNESCAPED_UNICODE);
    }
}
