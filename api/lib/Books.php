<?php
declare(strict_types=1);

/**
 * « Bibliothèque »: the public list of books, in the order chosen by the administrators. A book may have a link
 * (to read or download it) and a cover, stored under uploads/books/ at COVER_WIDTH x COVER_HEIGHT at most.
 * "category" is the section of the page (« Rubrique »); "tags" are its categories (« Catégorie »), as many as
 * needed: "_Hoppe" for an author, "Économie" for a category proper.
 * The texts above and below the list are Markdown, kept in page_texts, in French and in English ("_en"; empty = the French one
 * shows). "library_tags_en" gives the categories in English, one per line: "Économie = Economics".
 */
final class Books
{
    public const CATEGORIES = ['livre', 'fiction'];
    public const LANGUAGES = ['fr', 'en'];
    /** Texts of the page and their maximum length. */
    public const TEXTS = ['library_intro' => 5000, 'library_sources' => 20000, 'library_intro_en' => 5000, 'library_sources_en' => 20000, 'library_tags_en' => 5000];
    private const MAX_TAG = 60;
    private const MAX_TAGS = 500;
    private const COVER_WIDTH = 440;
    private const COVER_HEIGHT = 720;

    public static function list(): array
    {
        return array_map(self::shape(...), Db::all('SELECT * FROM books ORDER BY position, id'));
    }

    public static function find(int $id): array
    {
        $row = Db::one('SELECT * FROM books WHERE id = ?', [$id]);
        return $row ? self::shape($row) : throw HttpError::notFound('Livre introuvable.');
    }

    /** @return array<string, string> e.g. ["library_intro" => "…", "library_sources" => "…"] */
    public static function texts(): array
    {
        $found = array_column(Db::all('SELECT name, body FROM page_texts WHERE name IN (' . Db::placeholders(self::TEXTS) . ')', array_keys(self::TEXTS)), 'body', 'name');
        return array_map(static fn(string $name): string => (string) ($found[$name] ?? ''), array_combine(array_keys(self::TEXTS), array_keys(self::TEXTS)));
    }

    public static function saveTexts(array $texts): void
    {
        foreach ($texts as $name => $body) {
            $row = ['body' => $body, 'updated_at' => Util::now()];
            if (Db::val('SELECT name FROM page_texts WHERE name = ?', [$name]) === null) {
                Db::insert('page_texts', ['name' => $name] + $row);
            } else {
                Db::update('page_texts', $row, 'name = ?', [$name]);
            }
        }
    }

    /**
     * Checks the fields of a book. "cover" is optional: absent = unchanged, null = none, otherwise an image
     * made by coverFromUpload(). "tags" is optional too: categories separated by commas.
     */
    public static function row(array $in): array
    {
        $v = new V($in);
        $row = [
            'title' => $v->str('title', 1, 300),
            'subtitle' => $v->str('subtitle', 0, 300, false),
            'author' => $v->str('author', 0, 300, false),
            'lang' => $v->in('lang', self::LANGUAGES),
            'category' => $v->in('category', self::CATEGORIES),
            'url' => $v->url('url', false),
        ];
        if (array_key_exists('tags', $in)) {
            $row['tags'] = self::tags((string) $v->str('tags', 0, self::MAX_TAGS, false));
            if (mb_strlen($row['tags']) > self::MAX_TAGS) {
                $v->error('tags', self::MAX_TAGS . ' caractères maximum.');
            }
            foreach (self::split($row['tags']) as $tag) {
                if (mb_strlen($tag) > self::MAX_TAG) {
                    $v->error('tags', self::MAX_TAG . ' caractères maximum par catégorie. Séparez-les par des virgules.');
                }
            }
        }
        $v->check();
        if (array_key_exists('cover', $in)) {
            $row['cover_url'] = $in['cover'] === null ? null : self::store(Images::fromDataUrl($in['cover'], 'cover',
                static fn(int $w, int $h): bool => $w <= self::COVER_WIDTH && $h <= self::COVER_HEIGHT));
        }
        return $row;
    }

    /** " _ Hoppe,économie, hoppe, _ " -> "_Hoppe, économie" */
    private static function tags(string $text): string
    {
        $tags = [];
        foreach (self::split(preg_replace('/\s+/u', ' ', $text) ?? '') as $tag) {
            $name = ltrim($tag, '_ ');
            $key = Util::ascii($name);
            if ($name !== '' && ($tag[0] === '_' || !isset($tags[$key]))) {
                $tags[$key] = ($tag[0] === '_' ? '_' : '') . $name;
            }
        }
        return implode(', ', $tags);
    }

    /** @return string[] */
    private static function split(string $tags): array
    {
        return array_values(array_filter(array_map('trim', explode(',', $tags)), static fn(string $t): bool => $t !== ''));
    }

    /** Adds a book at the top of the list. */
    public static function add(array $row, ?int $userId): int
    {
        $top = (int) (Db::val('SELECT MIN(position) FROM books') ?? 1) - 1;
        return Db::insert('books', $row + ['position' => $top, 'created_by' => $userId, 'created_at' => Util::now(), 'updated_at' => Util::now()]);
    }

    public static function update(int $id, array $row): void
    {
        $old = self::find($id)['cover'];
        Db::update('books', $row + ['updated_at' => Util::now()], 'id = ?', [$id]);
        if ($old && array_key_exists('cover_url', $row)) {
            Uploads::delete($old);
        }
    }

    public static function delete(int $id): void
    {
        $cover = Db::val('SELECT cover_url FROM books WHERE id = ?', [$id]);
        Db::exec('DELETE FROM books WHERE id = ?', [$id]);
        if ($cover) {
            Uploads::delete($cover);
        }
    }

    public static function coverFromUpload(array $file): string
    {
        return self::cover(Images::fromUpload($file));
    }

    /** The picture reduced to the size of a cover (never enlarged), on white where it is transparent, as JPEG bytes. */
    public static function cover(GdImage $src): string
    {
        [$w, $h] = [imagesx($src), imagesy($src)];
        $scale = min(1, self::COVER_WIDTH / $w, self::COVER_HEIGHT / $h);
        [$cw, $ch] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
        $img = imagecreatetruecolor($cw, $ch);
        imagefill($img, 0, 0, imagecolorallocate($img, 255, 255, 255));
        imagecopyresampled($img, $src, 0, 0, 0, 0, $cw, $ch, $w, $h);
        return Images::jpeg($img);
    }

    /** Stores a cover and returns its address. */
    public static function store(string $jpeg): string
    {
        return Images::store($jpeg, 'books');
    }

    private static function shape(array $b): array
    {
        return [
            'id' => (int) $b['id'],
            'title' => $b['title'],
            'subtitle' => $b['subtitle'],
            'author' => $b['author'],
            'tags' => self::split($b['tags']),
            'lang' => $b['lang'],
            'category' => $b['category'],
            'url' => $b['url'],
            'cover' => $b['cover_url'],
        ];
    }
}
