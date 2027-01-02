<?php
declare(strict_types=1);

// Fills an empty « Bibliothèque » from a JSON file:
//   { "texts": { "library_intro": "…", "library_sources": "…" },
//     "books": [ { "title", "subtitle", "author", "tags": "_Hoppe, Économie", "lang", "category", "url", "cover": "covers/001.jpg" } ] }
// Paths are relative to the JSON file. In the texts, ![](file:picture.png) is replaced with the stored picture.
// Usage:  php api/cli/import-books.php <file.json>
if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/lib/bootstrap.php';

$file = $argv[1] ?? '';
$data = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
if (!is_array($data) || !is_array($data['books'] ?? null)) {
    fwrite(STDERR, "Usage: php api/cli/import-books.php <file.json>\n");
    exit(1);
}
if (Db::val('SELECT COUNT(*) FROM books')) {
    fwrite(STDERR, "The library already contains books. Nothing was changed.\n");
    exit(1);
}
$dir = dirname($file);
$read = static function (string $name) use ($dir): GdImage {
    return Images::decode(is_file("$dir/$name") ? (string) file_get_contents("$dir/$name") : '');
};

// Everything is checked before anything is saved.
$rows = $covers = [];
foreach ($data['books'] as $i => $book) {
    try {
        $rows[] = Books::row(array_diff_key($book, ['cover' => 0]));
        $covers[] = isset($book['cover']) ? Books::cover($read($book['cover'])) : null;
    } catch (HttpError $e) {
        fwrite(STDERR, "Book $i (" . ($book['title'] ?? '?') . "): {$e->getMessage()} " . json_encode($e->fields, JSON_UNESCAPED_UNICODE) . "\n");
        exit(1);
    }
}
$pictures = [];
$texts = [];
foreach (array_intersect_key($data['texts'] ?? [], Books::TEXTS) as $name => $body) {
    $texts[$name] = preg_replace_callback('/\]\(file:([^)]+)\)/', static function (array $m) use (&$pictures, $read): string {
        $pictures[$m[1]] ??= Images::store(Images::jpeg($read($m[1])), 'books');
        return "]({$pictures[$m[1]]})";
    }, $body);
}
Db::tx(static function () use ($rows, $covers, $texts): void {
    foreach ($rows as $i => $row) {
        $row['cover_url'] = $covers[$i] === null ? null : Books::store($covers[$i]);
        Db::insert('books', $row + ['position' => $i, 'created_at' => Util::now(), 'updated_at' => Util::now()]);
    }
    Books::saveTexts($texts);
});
echo count($rows) . ' books imported, ' . count(array_filter($covers)) . " with a cover.\n";
