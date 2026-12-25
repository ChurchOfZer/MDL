<?php
declare(strict_types=1);

/**
 * Puts the content of a backup back: the rows of every table, and the images. The program and the structure of
 * the database stay those of the running site, so an archive can never bring code in, nor undo an update.
 * Everything is read and checked first, the current state is saved, then the rows change in one transaction.
 */
final class Restore
{
    private const IMAGE = '#^public_html/uploads/((?:[\w-]+/)*[\w-]+\.(?:jpe?g|png|gif|webp))$#Di';

    /** What restoring would change, for the confirmation screen. */
    public static function preview(string $id, array $user): array
    {
        $file = Backup::path($id);
        $manifest = Backup::manifest($file);
        $zip = Backup::open($file);
        try {
            $me = self::check($zip, $manifest, $user);
            $tables = [];
            foreach (Backup::savedTables() as $table) {
                $tables[] = ['name' => $table, 'now' => (int) Db::val("SELECT COUNT(*) FROM $table"), 'backup' => (int) ($manifest['tables'][$table] ?? 0)];
            }
            return ['backup' => Backup::describe($id), 'tables' => $tables, 'images' => count(self::images($zip)), 'keeps_session' => $me];
        } finally {
            $zip->close();
        }
    }

    /** @return array{safety: string, images: int, skipped: string[], keeps_session: bool} */
    public static function run(string $id, array $user): array
    {
        $file = Backup::path($id);
        $manifest = Backup::manifest($file);
        Backup::lock();
        ignore_user_abort(true);
        set_time_limit(0);
        $zip = Backup::open($file);
        try {
            $me = self::check($zip, $manifest, $user);
            $safety = Backup::create('donnees', '-avant-restauration');
            // Images first: if one can't be written, the database hasn't changed yet.
            [$images, $skipped] = self::restoreImages($zip);
            $session = $me ? Db::one('SELECT * FROM sessions WHERE id = ?', [Auth::sessionId()]) : null;
            Db::tx(static function () use ($zip, $session): void {
                foreach (array_reverse(Backup::tables()) as $table) {
                    Db::exec("DELETE FROM $table");
                }
                foreach (Backup::savedTables() as $table) {
                    self::insertRows($zip, $table);
                }
                if ($session) {
                    Db::insert('sessions', $session);
                }
            });
            Backup::keepOnly($id, $safety);
            return ['safety' => $safety, 'images' => $images, 'skipped' => $skipped, 'keeps_session' => (bool) $session];
        } finally {
            $zip->close();
        }
    }

    /**
     * Reads every row without changing anything, and refuses an archive that is damaged or that this version of
     * the site can't take. Returns whether the person restoring is an administrator in the backup too.
     */
    private static function check(ZipArchive $zip, array $manifest, array $user): bool
    {
        $unknown = array_diff(array_keys($manifest['tables']), Backup::savedTables());
        if ($unknown) {
            throw new HttpError(422, 'Cette sauvegarde vient d\'une version plus récente du site (' . implode(', ', $unknown) . ').');
        }
        $admins = 0;
        $me = false;
        foreach ($manifest['tables'] as $table => $expected) {
            $columns = array_flip(self::columns($table));
            $count = 0;
            foreach (self::rows($zip, $table) as $row) {
                $extra = array_diff_key($row, $columns);
                if ($extra) {
                    throw new HttpError(422, "Cette sauvegarde vient d'une version plus récente du site ($table." . array_key_first($extra) . ').');
                }
                if ($table === 'users' && !empty($row['is_admin'])) {
                    $admins++;
                    $me = $me || ((int) $row['id'] === $user['id'] && mb_strtolower((string) $row['email']) === mb_strtolower($user['email']));
                }
                $count++;
            }
            if ($count !== $expected) {
                throw self::damaged();
            }
        }
        if (!$admins) {
            throw new HttpError(422, 'Cette sauvegarde ne contient aucun administrateur : plus personne ne pourrait gérer le site.');
        }
        return $me;
    }

    private static function insertRows(ZipArchive $zip, string $table): void
    {
        if ($zip->locateName("donnees/$table.jsonl") === false) {
            return; // a table added since: it was empty then
        }
        $statement = null;
        $current = null;
        foreach (self::rows($zip, $table) as $row) {
            $columns = array_keys($row);
            if ($columns !== $current) {
                $statement = Db::pdo()->prepare("INSERT INTO $table (" . implode(', ', $columns) . ') VALUES (' . Db::placeholders($columns) . ')');
                $current = $columns;
            }
            $statement->execute(array_values($row));
        }
    }

    /** @return Generator<array<string, scalar|null>> */
    private static function rows(ZipArchive $zip, string $table): Generator
    {
        $stream = $zip->getStream("donnees/$table.jsonl");
        if (!$stream) {
            throw self::damaged();
        }
        try {
            while (($line = fgets($stream)) !== false) {
                $row = json_decode($line, true);
                if (!is_array($row) || !$row || array_filter($row, static fn(mixed $v): bool => is_array($v))) {
                    throw self::damaged();
                }
                yield $row;
            }
        } finally {
            fclose($stream);
        }
    }

    private static function columns(string $table): array
    {
        return Db::isSqlite()
            ? array_column(Db::all("PRAGMA table_info($table)"), 'name')
            : array_column(Db::all('SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$table]), 'name');
    }

    /** @return array<int, string> position in the archive => path under uploads/ */
    private static function images(ZipArchive $zip): array
    {
        $images = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            if (preg_match(self::IMAGE, (string) $zip->getNameIndex($i), $m)) {
                $images[$i] = $m[1];
            }
        }
        return $images;
    }

    /**
     * Writes the images that are missing or different. Those added since the backup stay on the disk, unused.
     * @return array{0: int, 1: string[]} images written, and files left out because they aren't images
     */
    private static function restoreImages(ZipArchive $zip): array
    {
        $written = 0;
        $skipped = [];
        foreach (self::images($zip) as $i => $path) {
            $stat = $zip->statIndex($i);
            if (Uploads::has($path, (int) $stat['size'], (int) $stat['crc'])) {
                continue;
            }
            $bytes = $zip->getFromIndex($i);
            if ($bytes === false || strlen($bytes) !== $stat['size']) {
                throw self::damaged();
            }
            if (!@getimagesizefromstring($bytes)) {
                $skipped[] = $path;
                continue;
            }
            Uploads::replace($path, $bytes);
            $written++;
        }
        return [$written, $skipped];
    }

    private static function damaged(): HttpError
    {
        return new HttpError(422, 'Cette sauvegarde est abîmée ou incomplète. Rien n\'a été modifié.');
    }
}
