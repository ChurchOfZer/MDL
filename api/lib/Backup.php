<?php
declare(strict_types=1);

/**
 * Backups of the site, managed in Gestion > Sauvegardes and kept in mdl-storage/backups (outside the web root).
 * An archive holds, laid out as on the server so that it can be unpacked on a new hosting:
 *
 *   LISEZMOI.txt            how to put the site back online
 *   manifest.json           date, kind, number of rows and files (checked before restoring)
 *   base-de-donnees.sql     tables and rows for MySQL, to import on a new hosting
 *   donnees/<table>.jsonl   the same rows, one JSON object per line, read by Restore
 *   mdl-config.php          the settings, and mdl-secrets.php to fill in (passwords are never saved)
 *   public_html/            uploads/, plus the whole site in a "complete" archive
 *
 * Restoring from Gestion (see Restore) only takes the rows and the images, never code.
 *
 * The server keeps one archive: a new one replaces it once it is complete (see keepOnly).
 */
final class Backup
{
    public const FORMAT = 1;
    /** Saved without their rows: they only make sense on the running site. */
    private const NO_ROWS = ['sessions', 'throttle'];
    /** At the top of the site folder: the host's own folders and logs, and mdl-*.php when they live there. */
    private const NOT_SITE = '/^(cgi-bin|\.well-known|error_log|php_errorlog|mdl-.*)$/i';
    /** Already compressed: stored as they are, which is much faster. */
    private const STORED = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'woff', 'woff2', 'zip', 'gz', 'mp3', 'mp4', 'webm', 'pdf'];
    private const ID = '/^mdl-(complete|donnees)-\d{8}-\d{6}(-importee|-avant-restauration)?$/D';
    private const MAX_IMPORT = 2 * 1024 ** 3;

    /** @var resource|null */
    private static $lock = null;

    // ---- The archives on the server -------------------------------------------

    public static function list(): array
    {
        self::cleanUp();
        $list = [];
        foreach (glob(self::dir() . '/mdl-*.zip') ?: [] as $file) {
            $id = basename($file, '.zip');
            if (preg_match(self::ID, $id)) {
                $list[] = self::describe($id);
            }
        }
        usort($list, static fn(array $a, array $b): int => [$b['created_at'], $b['id']] <=> [$a['created_at'], $a['id']]);
        return $list;
    }

    public static function describe(string $id): array
    {
        $file = self::path($id);
        preg_match(self::ID, $id, $m);
        try {
            $created = self::manifest($file)['created_at'];
        } catch (HttpError) {
            $created = Util::isoTs((int) filemtime($file));
        }
        return [
            'id' => $id,
            'kind' => $m[1],
            'origin' => match ($m[2] ?? '') { '-importee' => 'import', '-avant-restauration' => 'safety', default => 'manual' },
            'created_at' => $created,
            'size' => (int) filesize($file),
        ];
    }

    public static function path(string $id): string
    {
        $file = self::dir() . "/$id.zip";
        if (!preg_match(self::ID, $id) || !is_file($file)) {
            throw HttpError::notFound('Sauvegarde introuvable.');
        }
        return $file;
    }

    public static function delete(string $id): void
    {
        self::lock();
        if (!unlink(self::path($id))) {
            throw new RuntimeException("Could not delete backup $id");
        }
    }

    /** Deletes every archive but these. Call it last, once the one to keep is known to be good. */
    public static function keepOnly(string ...$ids): void
    {
        self::lock();
        foreach (glob(self::dir() . '/mdl-*.zip') ?: [] as $file) {
            $id = basename($file, '.zip');
            if (preg_match(self::ID, $id) && !in_array($id, $ids, true) && !@unlink($file)) {
                Log::error(new RuntimeException("Could not delete old backup $id"));
            }
        }
    }

    /** Sends an archive. Ranges are supported, so the browser can resume a download that was cut. */
    public static function send(string $id): string
    {
        $file = self::path($id);
        $size = (int) filesize($file);
        [$start, $end] = [0, $size - 1];
        $ifRange = Http::header('If-Range');
        if (preg_match('/^bytes=(\d+)-(\d*)$/', Http::header('Range'), $m) && ($ifRange === '' || $ifRange === "\"$id\"")) {
            $start = (int) $m[1];
            $end = $m[2] === '' ? $end : min($end, (int) $m[2]);
            if ($start > $end) {
                header("Content-Range: bytes */$size");
                throw new HttpError(416, 'Portion de fichier invalide.');
            }
            http_response_code(206);
            header("Content-Range: bytes $start-$end/$size");
        }
        set_time_limit(0);
        while (ob_get_level()) {
            ob_end_clean();
        }
        header('Content-Type: application/zip');
        header("Content-Disposition: attachment; filename=\"$id.zip\"");
        header('Content-Length: ' . ($end - $start + 1));
        header('Accept-Ranges: bytes');
        header("ETag: \"$id\"");
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        $in = fopen($file, 'rb');
        fseek($in, $start);
        for ($left = $end - $start + 1; $left > 0 && !connection_aborted(); $left -= strlen($chunk)) {
            $chunk = fread($in, min(1 << 20, $left));
            if ($chunk === false || $chunk === '') {
                break;
            }
            echo $chunk;
            flush();
        }
        fclose($in);
        return Http::SENT;
    }

    /**
     * Receives an archive in pieces (it can be larger than one request may carry).
     * Each piece says where it starts; the answer says how much is there, so a lost piece is simply sent again.
     */
    public static function receive(string $upload, int $offset, int $total, array $piece): array
    {
        if (!preg_match('/^[a-f0-9]{32}$/D', $upload) || $offset < 0 || $total < 1) {
            throw new HttpError(422, 'Envoi invalide.');
        }
        if ($total > self::MAX_IMPORT) {
            throw new HttpError(422, 'Archive trop lourde (2 Go maximum).');
        }
        if (($piece['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new HttpError(422, 'Une partie du fichier n\'est pas arrivée.');
        }
        self::lock();
        $part = self::dir() . "/envoi-$upload.part";
        $have = is_file($part) ? (int) filesize($part) : 0;
        if ($offset === $have && $have + $piece['size'] <= $total) {
            $bytes = (string) file_get_contents($piece['tmp_name']);
            if (file_put_contents($part, $bytes, FILE_APPEND) !== strlen($bytes)) {
                @unlink($part);
                throw new HttpError(507, 'Archive non enregistrée : l\'espace disque du serveur est peut-être plein.');
            }
            $have += strlen($bytes);
        }
        if ($have < $total) {
            return ['received' => $have];
        }
        try {
            $kind = self::manifest($part)['kind'];
        } catch (HttpError $e) {
            unlink($part);
            throw $e;
        }
        $id = self::newId($kind, '-importee');
        rename($part, self::dir() . "/$id.zip");
        return ['received' => $have, 'backup' => self::describe($id)];
    }

    /** What an archive says about itself. Refuses a file that isn't one of ours. */
    public static function manifest(string $file): array
    {
        $zip = self::open($file);
        $m = json_decode((string) $zip->getFromName('manifest.json', 1 << 20), true);
        $zip->close();
        if (!is_array($m) || !is_int($m['format'] ?? null) || !is_array($m['tables'] ?? null)
            || !in_array($m['kind'] ?? null, ['complete', 'donnees'], true) || !is_string($m['created_at'] ?? null)) {
            throw new HttpError(422, 'Ce fichier n\'est pas une sauvegarde de ce site.');
        }
        if ($m['format'] > self::FORMAT) {
            throw new HttpError(422, 'Cette sauvegarde vient d\'une version plus récente du site.');
        }
        return $m;
    }

    public static function open(string $file): ZipArchive
    {
        $zip = new ZipArchive();
        if ($zip->open($file, ZipArchive::RDONLY) !== true) {
            throw new HttpError(422, 'Ce fichier n\'est pas une archive .zip lisible, ou il est incomplet.');
        }
        return $zip;
    }

    // ---- Making one -----------------------------------------------------------

    /** The program can only be saved from a published site, not from the source folder (local development). */
    public static function canBeComplete(): bool
    {
        return is_file(self::siteDir() . '/index.html') && is_dir(self::siteDir() . '/assets');
    }

    /** @return string the id of the new archive */
    public static function create(string $kind, string $suffix = ''): string
    {
        $complete = $kind === 'complete';
        if ($complete && !self::canBeComplete()) {
            throw new HttpError(422, 'Le site complet ne peut être sauvegardé que depuis le site publié.');
        }
        self::lock();
        ignore_user_abort(true); // if the browser gives up waiting, the archive still ends up in the list
        set_time_limit(0);
        $id = self::newId($kind, $suffix);
        $tmp = self::dir() . '/tmp-' . bin2hex(random_bytes(6));
        mkdir($tmp, 0700);
        try {
            $tables = self::dumpTables($tmp);
            $zip = new ZipArchive();
            if ($zip->open("$tmp/archive.zip", ZipArchive::CREATE) !== true) {
                throw new RuntimeException('Could not create the archive');
            }
            $uploads = self::addFolder($zip, self::uploadsDir(), 'public_html/uploads');
            $site = $complete ? self::addFolder($zip, self::siteDir(), 'public_html', true) : 0;
            $manifest = [
                'format' => self::FORMAT,
                'kind' => $kind,
                'created_at' => Util::isoTs(time()),
                'site' => (string) Config::get('app_url'),
                'php' => PHP_VERSION,
                'tables' => $tables,
                'uploads' => $uploads,
                'site_files' => $site,
            ];
            $zip->addFromString('manifest.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
            $zip->addFromString('LISEZMOI.txt', self::readme($manifest));
            $zip->addFromString('mdl-config.php', self::configFile());
            $zip->addFromString('mdl-secrets.php', (string) file_get_contents(Config::apiDir() . '/secrets.sample.php'));
            $zip->addFile("$tmp/base-de-donnees.sql", 'base-de-donnees.sql');
            foreach (array_keys($tables) as $table) {
                $zip->addFile("$tmp/$table.jsonl", "donnees/$table.jsonl");
            }
            if (!$zip->close()) {
                throw new RuntimeException('Could not write the archive');
            }
            rename("$tmp/archive.zip", self::dir() . "/$id.zip");
        } catch (Throwable $e) {
            Log::error($e);
            throw new HttpError(500, 'La sauvegarde n\'a pas pu être créée. L\'espace disque du serveur est peut-être plein : supprimez la sauvegarde du serveur après l\'avoir téléchargée, puis réessayez.');
        } finally {
            self::removeFolder($tmp);
        }
        return $id;
    }

    /** Tables of the app in the order of the schema file: a table always comes after those it refers to. */
    public static function tables(): array
    {
        return array_keys(self::schema());
    }

    /** Tables whose rows are saved. */
    public static function savedTables(): array
    {
        return array_values(array_diff(self::tables(), self::NO_ROWS));
    }

    /** One archive, import or restoration at a time. Released at the end of the request. */
    public static function lock(): void
    {
        if (self::$lock) {
            return;
        }
        $lock = fopen(self::dir() . '/.lock', 'c');
        if (!flock($lock, LOCK_EX | LOCK_NB)) {
            throw HttpError::conflict('Une sauvegarde ou une restauration est déjà en cours. Réessayez dans un instant.');
        }
        self::$lock = $lock;
    }

    /** @return array<string, string> table => its CREATE TABLE statement for MySQL */
    private static function schema(): array
    {
        $sql = (string) file_get_contents(Config::apiDir() . '/schema/mysql.sql');
        preg_match_all('/^CREATE TABLE (\w+) \(.*?^\)[^;]*;/ms', $sql, $m);
        return array_combine($m[1], $m[0]);
    }

    /**
     * Writes base-de-donnees.sql (every table of the database, even one added by hand) and one .jsonl per table
     * of the app, all as they were at the same instant.
     * @return array<string, int> rows per table of the app
     */
    private static function dumpTables(string $tmp): array
    {
        $schema = self::schema();
        $saved = self::savedTables();
        $counts = [];
        $sql = fopen("$tmp/base-de-donnees.sql", 'wb');
        self::put($sql, '-- ' . Config::get('app_url') . ', ' . gmdate('Y-m-d H:i') . " UTC\n"
            . "-- To import into an empty MySQL 8 database (phpMyAdmin > Import).\n\n"
            . "SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET sql_mode = 'NO_AUTO_VALUE_ON_ZERO';\nSET FOREIGN_KEY_CHECKS = 0;\n");
        $pdo = Db::pdo();
        $pdo->exec(Db::isSqlite() ? 'BEGIN' : 'START TRANSACTION WITH CONSISTENT SNAPSHOT');
        try {
            $all = Db::isSqlite() ? array_keys($schema) : array_column(Db::all(
                "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'"
            ), 'name');
            foreach (array_unique([...array_intersect(array_keys($schema), $all), ...$all]) as $table) {
                $name = self::name($table);
                $create = Db::isSqlite() ? rtrim($schema[$table], ';') : array_values(Db::one("SHOW CREATE TABLE $name"))[1];
                self::put($sql, "\n$create;\n");
                if (in_array($table, self::NO_ROWS, true)) {
                    continue;
                }
                $jsonl = in_array($table, $saved, true) ? fopen("$tmp/$table.jsonl", 'wb') : null;
                $count = self::dumpRows($name, $sql, $jsonl);
                if ($jsonl) {
                    $counts[$table] = $count;
                    fclose($jsonl);
                }
            }
        } finally {
            $pdo->exec('COMMIT');
        }
        self::put($sql, "\nSET FOREIGN_KEY_CHECKS = 1;\n");
        fclose($sql);
        return $counts;
    }

    /**
     * @param resource $sql
     * @param resource|null $jsonl
     */
    private static function dumpRows(string $name, $sql, $jsonl): int
    {
        $count = 0;
        $length = 0; // of the current INSERT: a new one is started before it gets too long for the server
        foreach (Db::pdo()->query("SELECT * FROM $name") as $row) {
            $values = '(' . implode(', ', array_map(self::literal(...), array_values($row))) . ')';
            if ($length === 0 || $length + strlen($values) > 500_000) {
                $insert = "INSERT INTO $name (" . implode(', ', array_map(self::name(...), array_keys($row))) . ") VALUES\n";
                self::put($sql, ($length ? ";\n" : '') . $insert . $values);
                $length = strlen($values);
            } else {
                self::put($sql, ",\n$values");
                $length += strlen($values);
            }
            if ($jsonl) {
                self::put($jsonl, json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n");
            }
            $count++;
        }
        if ($length) {
            self::put($sql, ";\n");
        }
        return $count;
    }

    private static function name(string $name): string
    {
        return '`' . str_replace('`', '``', $name) . '`';
    }

    /** A value as MySQL reads it. */
    private static function literal(mixed $v): string
    {
        return match (true) {
            $v === null => 'NULL',
            is_bool($v) => $v ? '1' : '0',
            is_int($v), is_float($v) => json_encode($v),
            !mb_check_encoding($v, 'UTF-8') => '0x' . bin2hex($v),
            default => "'" . strtr($v, ['\\' => '\\\\', "'" => "\\'", "\0" => '\\0', "\n" => '\\n', "\r" => '\\r', "\x1a" => '\\Z']) . "'",
        };
    }

    /** @param resource $file */
    private static function put($file, string $text): void
    {
        if (fwrite($file, $text) !== strlen($text)) {
            throw new RuntimeException('Could not write a temporary file');
        }
    }

    /** Adds a folder, empty subfolders included, without following links. Returns the number of files. */
    private static function addFolder(ZipArchive $zip, string $dir, string $as, bool $isSite = false): int
    {
        $skip = array_filter([realpath(self::uploadsDir()), realpath(Config::storageDir())]);
        $keep = static fn(SplFileInfo $f, mixed $key, RecursiveDirectoryIterator $in): bool => !$f->isLink() && $f->isReadable()
            && !($isSite && $in->getSubPath() === '' && preg_match(self::NOT_SITE, $f->getFilename()))
            && !($isSite && $f->isDir() && in_array($f->getRealPath(), $skip, true));
        $files = new RecursiveIteratorIterator(
            new RecursiveCallbackFilterIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), $keep),
            RecursiveIteratorIterator::SELF_FIRST
        );
        $count = 0;
        foreach ($files as $f) {
            $name = "$as/" . str_replace('\\', '/', substr($f->getPathname(), strlen($dir) + 1));
            if ($f->isDir()) {
                $zip->addEmptyDir($name);
                continue;
            }
            $zip->addFile($f->getPathname(), $name);
            if (in_array(strtolower($f->getExtension()), self::STORED, true)) {
                $zip->setCompressionName($name, ZipArchive::CM_STORE);
            }
            $count++;
        }
        return $count;
    }

    /** The site's own settings file, or the blank template if passwords were written in it. */
    private static function configFile(): string
    {
        $text = (string) file_get_contents(Config::file());
        foreach (['db.pass', 'mail.password'] as $key) {
            $secret = (string) Config::get($key, '');
            if ($secret !== '' && (str_contains($text, $secret) || str_contains($text, addcslashes($secret, "\\'")))) {
                return (string) file_get_contents(Config::apiDir() . '/config.sample.php');
            }
        }
        return basename(Config::file()) === 'config.dev.php' ? (string) file_get_contents(Config::apiDir() . '/config.sample.php') : $text;
    }

    private static function readme(array $manifest): string
    {
        $complete = $manifest['kind'] === 'complete';
        $date = gmdate('d/m/Y à H:i', Util::ts(rtrim(str_replace('T', ' ', $manifest['created_at']), 'Z'))) . ' UTC';
        $what = $complete ? 'Site complet : programme, pages, images et base de données.' : 'Données seulement : base de données et images. Le programme du site n\'y est pas.';
        $unpack = $complete
            ? "Envoyez cette archive dans le dossier du site (celui qui contient public_html)\n   et extrayez-la. Elle remplit public_html."
            : "Publiez d'abord le programme du site (deploy.ps1, dans le dossier du projet), puis\n   envoyez cette archive dans le dossier du site (celui qui contient public_html)\n   et extrayez-la. Elle ajoute les images dans public_html/uploads.";
        return str_replace("\n", "\r\n", <<<TXT
            SAUVEGARDE DE {$manifest['site']}
            Faite le $date
            $what

            Cette archive contient les adresses e-mail des membres et leurs mots de passe chiffrés :
            gardez-la en lieu sûr et ne la publiez pas.


            REVENIR EN ARRIÈRE SUR LE SITE EXISTANT
            N'extrayez rien : dans le site, ouvrez Gestion > Sauvegardes, importez l'archive si elle n'est
            plus dans la liste, puis cliquez sur Restaurer.


            REMETTRE LE SITE EN LIGNE SUR UN NOUVEL HÉBERGEMENT
            Il faut PHP 8.2 ou plus récent (avec pdo_mysql, mbstring, gd et zip), MySQL 8 et Apache.

            1. $unpack
            2. Créez une base de données MySQL et son utilisateur, avec tous les droits sur la base.
               Dans phpMyAdmin, ouvrez cette base vide et importez base-de-donnees.sql.
            3. À côté de public_html, modifiez mdl-config.php : app_url (l'adresse du site), le nom de la
               base (dbname) et son utilisateur. Vérifiez aussi les réglages d'e-mail.
            4. Dans mdl-secrets.php, au même endroit, mettez le mot de passe de la base.
               Les mots de passe du serveur ne sont jamais dans une sauvegarde.
            5. Activez HTTPS : le site l'exige.
            6. Ouvrez le site et connectez-vous avec votre mot de passe habituel.
            7. Supprimez du serveur l'archive, base-de-donnees.sql, le dossier donnees, manifest.json et ce fichier.

            TXT);
    }

    // ---- Folders --------------------------------------------------------------

    private static function dir(): string
    {
        $dir = Config::storageDir() . '/backups';
        if (!is_dir($dir)) {
            mkdir($dir, 0700, true);
        }
        if (!is_file("$dir/.htaccess")) {
            file_put_contents("$dir/.htaccess", "Require all denied\n"); // in case the storage folder is inside the web root
        }
        return $dir;
    }

    private static function siteDir(): string
    {
        return dirname(Config::apiDir());
    }

    private static function uploadsDir(): string
    {
        return Uploads::dir();
    }

    private static function newId(string $kind, string $suffix): string
    {
        for ($t = time(); is_file(self::dir() . '/' . ($id = "mdl-$kind-" . gmdate('Ymd-His', $t) . $suffix) . '.zip'); $t++);
        return $id;
    }

    /** Removes what an interrupted backup or import left behind, after a day. */
    private static function cleanUp(): void
    {
        foreach ([...(glob(self::dir() . '/tmp-*') ?: []), ...(glob(self::dir() . '/envoi-*.part') ?: [])] as $old) {
            if (filemtime($old) < time() - 86400) {
                is_dir($old) ? self::removeFolder($old) : @unlink($old);
            }
        }
    }

    private static function removeFolder(string $dir): void
    {
        array_map(unlink(...), array_filter(glob("$dir/*") ?: [], is_file(...)));
        @rmdir($dir);
    }
}
