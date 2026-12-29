<?php
declare(strict_types=1);

/**
 * Brings an existing database up to date with schema/*.sql (new installs already have everything).
 * Each step checks first, so running it again changes nothing. deploy.ps1 runs it after every upload.
 */
final class Migrations
{
    /** Columns added after the first release: [table, column, MySQL definition, SQLite definition]. */
    private const COLUMNS = [
        ['questions', 'image_url', 'VARCHAR(2048) NULL AFTER content', 'TEXT NULL'],
        ['attempt_answers', 'revealed', 'TINYINT(1) NOT NULL DEFAULT 0', 'INTEGER NOT NULL DEFAULT 0'],
        ['settings', 'image_blur_top', 'INT NOT NULL DEFAULT 55 AFTER sa_open', 'INTEGER NOT NULL DEFAULT 55'],
        ['settings', 'image_blur_bottom', 'INT NOT NULL DEFAULT 100 AFTER image_blur_top', 'INTEGER NOT NULL DEFAULT 100'],
        ['resources', 'position', 'INT NOT NULL DEFAULT 0 AFTER description', 'INTEGER NOT NULL DEFAULT 0'],
        ['flows', 'published', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER url', 'INTEGER NOT NULL DEFAULT 1'],
        ['resources', 'image_url', 'VARCHAR(255) NULL AFTER description', 'TEXT NULL'],
        ['memes', 'description', "VARCHAR(2000) NOT NULL DEFAULT '' AFTER title", "TEXT NOT NULL DEFAULT ''"],
        ['settings', 'wiki_open', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER sa_open', 'INTEGER NOT NULL DEFAULT 0'],
        ['resources', 'section', "VARCHAR(20) NOT NULL DEFAULT 'liens' AFTER id", "TEXT NOT NULL DEFAULT 'liens'"],
        ['flows', 'published_at', 'DATETIME NULL AFTER published', 'TEXT NULL'],
        ['posts', 'title_en', 'VARCHAR(200) NULL AFTER body', 'TEXT NULL'],
        ['posts', 'body_en', 'MEDIUMTEXT NULL AFTER title_en', 'TEXT NULL'],
        ['resources', 'title_en', 'VARCHAR(200) NULL AFTER description', 'TEXT NULL'],
        ['resources', 'description_en', 'TEXT NULL AFTER title_en', 'TEXT NULL'],
        ['meme_albums', 'name_en', 'VARCHAR(120) NULL AFTER name', 'TEXT NULL'],
        ['books', 'tags', "VARCHAR(500) NOT NULL DEFAULT '' AFTER author", "TEXT NOT NULL DEFAULT ''"],
    ];

    /** Tables added after the first release, created from schema/*.sql (in this order, for the foreign keys). */
    private const TABLES = ['wiki_pages', 'wiki_images', 'wiki_handles', 'flows', 'flow_revisions', 'meme_albums', 'memes', 'books', 'page_texts', 'request_messages'];

    /** @return string[] the changes made, e.g. ["questions.image_url", "table wiki_pages"] */
    public static function run(): array
    {
        $done = [];
        foreach (self::TABLES as $table) {
            if (self::hasTable($table)) {
                continue;
            }
            foreach (self::statementsFor($table) as $statement) {
                Db::pdo()->exec($statement);
            }
            $done[] = "table $table";
        }
        foreach (self::COLUMNS as [$table, $column, $mysql, $sqlite]) {
            if (self::hasColumn($table, $column)) {
                continue;
            }
            Db::pdo()->exec("ALTER TABLE $table ADD COLUMN $column " . (Db::isSqlite() ? $sqlite : $mysql));
            $done[] = "$table.$column";
            if ("$table.$column" === 'resources.position') {
                self::numberLinks();
            } elseif ("$table.$column" === 'flows.published_at') {
                self::dateFlows();
            }
        }
        return $done;
    }

    /** Links were listed newest first before they could be reordered: keep that order as the starting one. */
    private static function numberLinks(): void
    {
        $ids = array_column(Db::all('SELECT id FROM resources ORDER BY created_at DESC, id DESC'), 'id');
        Db::tx(static function () use ($ids): void {
            foreach ($ids as $i => $id) {
                Db::exec('UPDATE resources SET position = ? WHERE id = ?', [$i, (int) $id]);
            }
        });
    }

    /** The day a conversation went online was not kept: take the day of its first saved version. */
    private static function dateFlows(): void
    {
        Db::exec('UPDATE flows SET published_at = COALESCE((SELECT MIN(r.created_at) FROM flow_revisions r WHERE r.flow_id = flows.id), updated_at) WHERE published = 1');
    }

    private static function hasTable(string $table): bool
    {
        if (Db::isSqlite()) {
            return (bool) Db::val("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", [$table]);
        }
        return (bool) Db::val(
            'SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
            [$table]
        );
    }

    /** The CREATE TABLE statement of a table in the schema file, followed by its CREATE INDEX statements (SQLite). */
    private static function statementsFor(string $table): array
    {
        $sql = (string) file_get_contents(dirname(__DIR__) . '/schema/' . (Db::isSqlite() ? 'sqlite.sql' : 'mysql.sql'));
        $sql = preg_replace('/^--.*$/m', '', $sql) ?? '';
        $found = array_values(array_filter(
            array_map('trim', preg_split('/;\s*\n/', $sql) ?: []),
            static fn(string $s): bool => (bool) preg_match('/^CREATE (TABLE ' . $table . ' \(|INDEX \w+ ON ' . $table . '\()/', $s)
        ));
        if (!$found || !str_starts_with($found[0], 'CREATE TABLE')) {
            throw new RuntimeException("Table $table not found in the schema file");
        }
        return $found;
    }

    private static function hasColumn(string $table, string $column): bool
    {
        if (Db::isSqlite()) {
            return in_array($column, array_column(Db::all("PRAGMA table_info($table)"), 'name'), true);
        }
        return (bool) Db::val(
            'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
            [$table, $column]
        );
    }
}
