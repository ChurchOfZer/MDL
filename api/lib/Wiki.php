<?php
declare(strict_types=1);

/**
 * Wiki pages. Each page has a Markdown body, images shown in a grid below it, and handles:
 * links to other pages, drawn as dots around the page (side = top, right, bottom or left).
 * Drafts (published = 0) are seen only by administrators, and so are handles leading to them.
 * The wiki as a whole is public only once it is published (settings.wiki_open); until then, administrators only.
 */
final class Wiki
{
    public const SIDES = ['top', 'right', 'bottom', 'left'];
    public const MAX_IMAGES = 24;
    public const MAX_HANDLES = 40;

    /** Whether the visitor is an administrator. Anyone else is refused while the wiki is not published. */
    public static function reader(): bool
    {
        $admin = Auth::isAdmin();
        if (!$admin && !Settings::get()['wiki_open']) {
            throw HttpError::notFound('Le wiki n\'est pas encore publié.');
        }
        return $admin;
    }

    /** Table of contents: every page, sorted by its keyword (or title when it has none). */
    public static function list(bool $admin): array
    {
        $rows = Db::all('SELECT id, slug, title, keyword, published, updated_at FROM wiki_pages' . ($admin ? '' : ' WHERE published = 1'));
        $counts = [];
        if ($admin) {
            // For the configurator: how many images and handles each page has, and how many handles lead to it.
            foreach (['images' => 'SELECT page_id AS id, COUNT(*) AS n FROM wiki_images GROUP BY page_id',
                      'handles' => 'SELECT page_id AS id, COUNT(*) AS n FROM wiki_handles GROUP BY page_id',
                      'incoming' => 'SELECT target_id AS id, COUNT(*) AS n FROM wiki_handles GROUP BY target_id'] as $key => $sql) {
                foreach (Db::all($sql) as $r) {
                    $counts[$key][(int) $r['id']] = (int) $r['n'];
                }
            }
        }
        $pages = array_map(static function (array $p) use ($admin, $counts): array {
            $id = (int) $p['id'];
            $page = [
                'id' => $id,
                'slug' => $p['slug'],
                'title' => $p['title'],
                'keyword' => self::label($p),
                'published' => (bool) $p['published'],
            ];
            if ($admin) {
                $page += [
                    'images' => $counts['images'][$id] ?? 0,
                    'handles' => $counts['handles'][$id] ?? 0,
                    'incoming' => $counts['incoming'][$id] ?? 0,
                    'updated_at' => Util::iso($p['updated_at']),
                ];
            }
            return $page;
        }, $rows);
        usort($pages, static fn(array $a, array $b): int => strcmp(Util::ascii($a['keyword']), Util::ascii($b['keyword'])) ?: $a['id'] <=> $b['id']);
        return $pages;
    }

    public static function find(string $slugOrId): ?array
    {
        return Db::one('SELECT * FROM wiki_pages WHERE slug = ? OR id = ?', [$slugOrId, ctype_digit($slugOrId) ? (int) $slugOrId : 0]);
    }

    /** A page with its images and handles. Each handle carries a preview of its page, shown on hover. */
    public static function full(array $p, bool $admin): array
    {
        $images = array_map(static fn(array $i): array => [
            'url' => $i['url'],
            'caption' => $i['caption'] ?? '',
        ], Db::all('SELECT url, caption FROM wiki_images WHERE page_id = ? ORDER BY position, id', [(int) $p['id']]));

        $handles = Db::all(
            'SELECT h.side, t.id, t.slug, t.title, t.keyword, t.body, t.published,
                    (SELECT i.url FROM wiki_images i WHERE i.page_id = t.id ORDER BY i.position, i.id LIMIT 1) AS image
               FROM wiki_handles h JOIN wiki_pages t ON t.id = h.target_id
              WHERE h.page_id = ?' . ($admin ? '' : ' AND t.published = 1') . '
              ORDER BY h.position, h.id',
            [(int) $p['id']]
        );

        return [
            'id' => (int) $p['id'],
            'slug' => $p['slug'],
            'title' => $p['title'],
            'keyword' => $p['keyword'] ?? '',
            'body' => $p['body'],
            'published' => (bool) $p['published'],
            'updated_at' => Util::iso($p['updated_at']),
            'images' => $images,
            'handles' => array_map(static fn(array $h): array => [
                'side' => $h['side'],
                'page' => [
                    'id' => (int) $h['id'],
                    'slug' => $h['slug'],
                    'title' => $h['title'],
                    'keyword' => self::label($h),
                    'excerpt' => Posts::excerpt($h['body'], 160),
                    'image' => $h['image'],
                    'published' => (bool) $h['published'],
                ],
            ], $handles),
        ];
    }

    /** Validates a page sent by the configurator. Images and handles come as lists, in display order. */
    public static function input(int $selfId = 0): array
    {
        $in = Http::input();
        $v = new V($in);
        $page = [
            'title' => $v->str('title', 1, 200),
            'keyword' => $v->str('keyword', 0, 80, false) ?: null,
            'body' => $v->str('body', 0, 200000, false) ?? '',
            'published' => $v->bool('published', true) ? 1 : 0,
        ];

        $images = [];
        $list = $in['images'] ?? [];
        if (!is_array($list) || !array_is_list($list) || count($list) > self::MAX_IMAGES) {
            $v->error('images', 'Liste d\'images invalide (' . self::MAX_IMAGES . ' au maximum).');
            $list = [];
        }
        foreach ($list as $i => $img) {
            $url = is_array($img) && is_string($img['url'] ?? null) ? trim($img['url']) : '';
            $caption = is_array($img) && is_string($img['caption'] ?? null) ? trim($img['caption']) : '';
            if (!self::isImageUrl($url)) {
                $v->error('images', 'Image ' . ($i + 1) . ' : adresse invalide. Utilisez une image envoyée sur le site ou une adresse https://.');
            } elseif (mb_strlen($caption) > 200) {
                $v->error('images', 'Image ' . ($i + 1) . ' : légende trop longue (200 caractères maximum).');
            }
            $images[] = ['url' => $url, 'caption' => $caption !== '' ? $caption : null, 'position' => $i];
        }

        $handles = [];
        $list = $in['handles'] ?? [];
        if (!is_array($list) || !array_is_list($list) || count($list) > self::MAX_HANDLES) {
            $v->error('handles', 'Liste de poignées invalide (' . self::MAX_HANDLES . ' au maximum).');
            $list = [];
        }
        $existing = array_flip(array_map('intval', array_column(Db::all('SELECT id FROM wiki_pages'), 'id')));
        $seen = [];
        foreach ($list as $i => $h) {
            $target = is_array($h) ? filter_var($h['page_id'] ?? null, FILTER_VALIDATE_INT) : false;
            $side = is_array($h) ? ($h['side'] ?? null) : null;
            $n = $i + 1;
            if ($target === false || !isset($existing[$target])) {
                $v->error('handles', "Poignée $n : choisissez une page existante.");
            } elseif ($target === $selfId) {
                $v->error('handles', "Poignée $n : une page ne peut pas mener à elle-même.");
            } elseif (isset($seen[$target])) {
                $v->error('handles', "Poignée $n : cette page a déjà une poignée.");
            } elseif (!in_array($side, self::SIDES, true)) {
                $v->error('handles', "Poignée $n : côté invalide.");
            } else {
                $seen[$target] = true;
                $handles[] = ['target_id' => $target, 'side' => $side, 'position' => $i];
            }
        }
        $v->check();
        return [$page, $images, $handles];
    }

    /** Creates (id 0) or updates a page with its images and handles, all in one transaction. Returns the id. */
    public static function save(int $id, array $page, array $images, array $handles, ?int $authorId): int
    {
        return Db::tx(static function () use ($id, $page, $images, $handles, $authorId): int {
            $now = Util::now();
            if ($id === 0) {
                $id = Db::insert('wiki_pages', $page + [
                    'slug' => self::uniqueSlug($page['title']),
                    'author_id' => $authorId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            } else {
                Db::update('wiki_pages', $page + ['updated_at' => $now], 'id = ?', [$id]);
                Db::exec('DELETE FROM wiki_images WHERE page_id = ?', [$id]);
                Db::exec('DELETE FROM wiki_handles WHERE page_id = ?', [$id]);
            }
            foreach ($images as $img) {
                Db::insert('wiki_images', $img + ['page_id' => $id]);
            }
            foreach ($handles as $h) {
                Db::insert('wiki_handles', $h + ['page_id' => $id]);
            }
            return $id;
        });
    }

    public static function uniqueSlug(string $title): string
    {
        $base = Util::slug($title);
        $slug = $base;
        for ($i = 2; Db::val('SELECT id FROM wiki_pages WHERE slug = ?', [$slug]); $i++) {
            $slug = "$base-$i";
        }
        return $slug;
    }

    /** Uploaded to the site ("uploads/…") or an https:// address: nothing else can end up in an <img>. */
    public static function isImageUrl(string $url): bool
    {
        if (preg_match('#^/?uploads/[\w./-]+$#', $url) && !str_contains($url, '..')) {
            return true;
        }
        return mb_strlen($url) <= 500 && str_starts_with(strtolower($url), 'https://') && filter_var($url, FILTER_VALIDATE_URL) !== false;
    }

    private static function label(array $p): string
    {
        return trim((string) ($p['keyword'] ?? '')) !== '' ? $p['keyword'] : $p['title'];
    }
}
