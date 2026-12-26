<?php
declare(strict_types=1);

/** @var Router $router */

// ---- Wiki -------------------------------------------------------------------

$router->get('/wiki', static fn(): array => ['pages' => Wiki::list(Wiki::reader())]);

$router->get('/wiki/{slug}', static function (string $slug): array {
    $admin = Wiki::reader();
    $page = Wiki::find($slug);
    if (!$page || (!$page['published'] && !$admin)) {
        throw HttpError::notFound('Page introuvable.');
    }
    return ['page' => Wiki::full($page, $admin)];
});

// Publishes the whole wiki, or takes it off the site. Its pages are not changed.
$router->put('/admin/wiki', static function (): array {
    Auth::requireAdmin();
    $open = Http::input()['open'] ?? null;
    if (!is_bool($open)) {
        throw new HttpError(422, 'Indiquez si le wiki est publié.');
    }
    Db::update('settings', ['wiki_open' => $open ? 1 : 0, 'updated_at' => Util::now()], 'id = 1');
    Settings::forget();
    return ['open' => $open];
});

$router->post('/admin/wiki', static function (): array {
    $admin = Auth::requireAdmin();
    [$page, $images, $handles] = Wiki::input();
    $id = Wiki::save(0, $page, $images, $handles, (int) $admin['id']);
    return Http::created(['page' => Wiki::full(Wiki::find((string) $id), true)]);
});

$router->put('/admin/wiki/{id}', static function (string $id): array {
    Auth::requireAdmin();
    $id = (int) $id;
    if (!Db::val('SELECT id FROM wiki_pages WHERE id = ?', [$id])) {
        throw HttpError::notFound('Page introuvable.');
    }
    [$page, $images, $handles] = Wiki::input($id);
    Wiki::save($id, $page, $images, $handles, null);
    return ['page' => Wiki::full(Wiki::find((string) $id), true)];
});

// Handles of other pages that lead here are deleted with it (foreign keys).
$router->delete('/admin/wiki/{id}', static function (string $id): array {
    Auth::requireAdmin();
    Db::exec('DELETE FROM wiki_pages WHERE id = ?', [(int) $id]);
    return ['ok' => true];
});
