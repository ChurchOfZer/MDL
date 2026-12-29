<?php
declare(strict_types=1);

/** @var Router $router */

// ---- « Mèmes Libres » ---------------------------------------------------------

$router->get('/memes', static fn(): array => ['albums' => Memes::albums(Auth::isAdmin()), 'memes' => Memes::list()]);

// « Tout télécharger »: a .zip of the gallery, or of ?album=3.
$router->get('/memes/download', static function (): string {
    $album = $_GET['album'] ?? null;
    if ($album !== null && (!is_string($album) || !ctype_digit($album))) {
        throw HttpError::notFound('Album introuvable.');
    }
    [$file, $name] = MemeArchive::get($album === null ? null : (int) $album);
    return Http::sendFile($file, $name, basename($file, '.zip'));
});

/**
 * Prepares a batch: the albums it needs (created if missing) and where its images go in the gallery.
 * The images are then sent one by one, so a large folder never depends on a single huge request.
 */
$router->post('/admin/memes/batch', static function (): array {
    Auth::requireAdmin();
    $in = Http::input();
    $v = new V($in);
    $count = $v->int('count', 1, Memes::MAX_BULK);
    $names = $in['albums'] ?? [];
    if (!is_array($names) || !array_is_list($names) || count($names) > 500) {
        $v->error('albums', 'Liste d\'albums invalide.');
        $names = [];
    }
    foreach ($names as $name) {
        if (!is_string($name) || trim($name) === '' || mb_strlen(trim($name)) > 120) {
            $v->error('albums', 'Nom d\'album invalide (120 caractères maximum).');
        }
    }
    $v->check();
    return Db::tx(static fn(): array => [
        'albums' => array_map(static fn(string $n): int => Memes::albumNamed(trim($n)), $names),
        'position' => Memes::reserve($count),
    ]);
});

$router->post('/admin/memes', static function (): array {
    $admin = Auth::requireAdmin();
    $v = new V(Http::input());
    $title = $v->str('title', 1, 200);
    $position = $v->int('position', -2_000_000_000, 2_000_000_000, false);
    $v->check();
    [$meme, $duplicate] = Memes::add($_FILES['file'] ?? [], $title, Memes::albumId($_POST['album_id'] ?? null), $position, (int) $admin['id']);
    return $duplicate ? ['meme' => $meme, 'duplicate' => true] : Http::created(['meme' => $meme, 'duplicate' => false]);
});

$router->put('/admin/memes/move', static function (): array {
    Auth::requireAdmin();
    $ids = Memes::ids();
    $album = Memes::albumId(Http::input()['album_id'] ?? null);
    $from = Memes::albumsOf($ids);
    foreach (array_chunk($ids, 500) as $chunk) {
        Db::exec('UPDATE memes SET album_id = ? WHERE id IN (' . Db::placeholders($chunk) . ')', [$album, ...$chunk]);
    }
    return ['ok' => true, 'emptied' => Memes::dropEmpty($from)];
});

$router->post('/admin/memes/delete', static function (): array {
    Auth::requireAdmin();
    $ids = Memes::ids();
    $from = Memes::albumsOf($ids);
    return ['deleted' => Memes::delete($ids), 'emptied' => Memes::dropEmpty($from)];
});

$router->put('/admin/memes/{id}', static function (string $id): array {
    Auth::requireAdmin();
    if (!Memes::find((int) $id)) {
        throw HttpError::notFound('Image introuvable.');
    }
    $in = Http::input();
    $v = new V($in);
    $set = ['title' => $v->str('title', 1, 200)];
    if (array_key_exists('description', $in)) {
        $set['description'] = $v->str('description', 0, 2000, false);
    }
    $v->check();
    Db::update('memes', $set, 'id = ?', [(int) $id]);
    return ['meme' => Memes::find((int) $id)];
});

$albumName = static function (int $selfId): string {
    $v = new V(Http::input());
    $name = $v->str('name', 1, 120);
    $v->check();
    $other = Memes::findAlbum($name);
    if ($other !== null && $other !== $selfId) {
        throw new HttpError(422, 'Un album porte déjà ce nom.', ['name' => 'Un album porte déjà ce nom.']);
    }
    return $name;
};

$router->post('/admin/meme-albums', static function () use ($albumName): array {
    Auth::requireAdmin();
    return Http::created(['id' => Memes::albumNamed($albumName(0))]);
});

$router->put('/admin/meme-albums/{id}', static function (string $id) use ($albumName): array {
    Auth::requireAdmin();
    $id = (int) $id;
    if (!Db::val('SELECT id FROM meme_albums WHERE id = ?', [$id])) {
        throw HttpError::notFound('Album introuvable.');
    }
    $row = ['name' => $albumName($id)];
    if (array_key_exists('name_en', Http::input())) {
        $v = new V(Http::input());
        $row['name_en'] = $v->str('name_en', 0, 120, false) ?: null;
        $v->check();
    }
    Db::update('meme_albums', $row, 'id = ?', [$id]);
    return ['ok' => true];
});

// After a batch: an album prepared for it may have received nothing (images already in the gallery, or refused).
$router->post('/admin/meme-albums/tidy', static function (): array {
    Auth::requireAdmin();
    return ['emptied' => Memes::dropEmpty(Memes::ids())];
});

// Its images stay in the gallery without an album, unless "images": true asks to delete them too.
$router->delete('/admin/meme-albums/{id}', static function (string $id): array {
    Auth::requireAdmin();
    $id = (int) $id;
    if (Util::bool(Http::input()['images'] ?? false)) {
        Memes::delete(array_map('intval', array_column(Db::all('SELECT id FROM memes WHERE album_id = ?', [$id]), 'id')));
    }
    Db::exec('DELETE FROM meme_albums WHERE id = ?', [$id]);
    return ['ok' => true];
});
