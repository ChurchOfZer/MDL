<?php
declare(strict_types=1);

/** @var Router $router */

// ---- « Bibliothèque » ------------------------------------------------------------

$router->get('/books', static fn(): array => ['books' => Books::list(), 'texts' => Books::texts()]);

/** Reduces an uploaded cover. It is only stored when the book is saved. */
$router->post('/admin/books/cover', static function (): array {
    Auth::requireAdmin();
    return ['cover' => Images::toDataUrl(Books::coverFromUpload($_FILES['file'] ?? []))];
});

$router->post('/admin/books', static function (): array {
    $admin = Auth::requireAdmin();
    return Http::created(['book' => Books::find(Books::add(Books::row(Http::input()), (int) $admin['id']))]);
});

// Both declared before /admin/books/{id}, which would otherwise take "order" for an id.
$router->put('/admin/books/order', static function (): array {
    Auth::requireAdmin();
    Order::save('books', Http::input()['ids'] ?? null, 'La liste des livres a changé entre-temps. Rechargez la page, puis recommencez.');
    return ['ok' => true];
});

$router->put('/admin/books/texts', static function (): array {
    Auth::requireAdmin();
    $v = new V(Http::input());
    $texts = [];
    foreach (Books::TEXTS as $name => $max) {
        if (array_key_exists($name, Http::input())) {
            $texts[$name] = $v->str($name, 0, $max, false);
        }
    }
    $v->check();
    Books::saveTexts($texts);
    return ['texts' => Books::texts()];
});

$router->put('/admin/books/{id}', static function (string $id): array {
    Auth::requireAdmin();
    Books::find((int) $id); // 404 before a cover is stored
    Books::update((int) $id, Books::row(Http::input()));
    return ['book' => Books::find((int) $id)];
});

$router->delete('/admin/books/{id}', static function (string $id): array {
    Auth::requireAdmin();
    Books::delete((int) $id);
    return ['ok' => true];
});
