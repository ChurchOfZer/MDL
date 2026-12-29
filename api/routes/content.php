<?php
declare(strict_types=1);

/** @var Router $router */

// ---- Blog -----------------------------------------------------------------

// With ?lang=en, the English versions.
$router->get('/posts', static fn(): array => ['posts' => Posts::list(Auth::isAdmin(), ($_GET['lang'] ?? '') === 'en')]);

$router->get('/posts/{slug}', static function (string $slug): array {
    $post = Posts::find($slug);
    if ($post && ($_GET['lang'] ?? '') === 'en') {
        $post = Posts::english($post);
    }
    if (!$post || (!$post['published'] && !Auth::isAdmin())) {
        throw HttpError::notFound('Article introuvable.');
    }
    return ['post' => Posts::full($post)];
});

// The two versions of an article, for its editor.
$router->get('/admin/posts/{id}', static function (string $id): array {
    Auth::requireAdmin();
    $post = Posts::find($id) ?? throw HttpError::notFound('Article introuvable.');
    return ['post' => Posts::full($post) + ['title_en' => (string) $post['title_en'], 'body_en' => (string) $post['body_en']]];
});

// The page of an article. Outside /api: the site's .htaccess sends /blog/{slug} and /en/blog/{slug} here (not in development, where Vite serves the app).
$postPage = static function (string $slug, bool $english): string {
    [$html, $found] = PostPage::html($slug, $english);
    http_response_code($found ? 200 : 404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo $html;
    return Http::SENT;
};
$router->get('/blog/{slug}', static fn(string $slug): string => $postPage($slug, false));
$router->get('/en/blog/{slug}', static fn(string $slug): string => $postPage($slug, true));

$postInput = static function (): array {
    $v = new V(Http::input());
    $row = [
        'title' => $v->str('title', 1, 200),
        'body' => $v->str('body', 1, 200000),
        'cover_url' => $v->str('cover_url', 0, 500, false) ?: null,
        'published' => $v->bool('published', true) ? 1 : 0,
    ];
    // The English version, optional: a title and a text, or neither.
    if (array_key_exists('title_en', Http::input()) || array_key_exists('body_en', Http::input())) {
        $row['title_en'] = $v->str('title_en', 0, 200, false) ?: null;
        $row['body_en'] = $v->str('body_en', 0, 200000, false) ?: null;
        if (!$row['title_en'] && $row['body_en']) {
            $v->error('title_en', 'Donnez un titre à la version anglaise.');
        } elseif ($row['title_en'] && !$row['body_en']) {
            $v->error('body_en', 'Écrivez la version anglaise, ou effacez son titre.');
        }
    }
    if ($row['cover_url'] && !preg_match('#^(uploads/|/uploads/|https://)#', $row['cover_url'])) {
        $v->error('cover_url', 'Image invalide.');
    }
    $v->check();
    return $row;
};

$router->post('/admin/posts', static function () use ($postInput): array {
    $admin = Auth::requireAdmin();
    $row = $postInput();
    $id = Db::insert('posts', $row + [
        'author_id' => $admin['id'],
        'slug' => Posts::uniqueSlug($row['title']),
        'created_at' => Util::now(),
        'updated_at' => Util::now(),
    ]);
    return Http::created(['post' => Posts::full(Posts::find((string) $id))]);
});

$router->put('/admin/posts/{id}', static function (string $id) use ($postInput): array {
    Auth::requireAdmin();
    $old = Db::one('SELECT cover_url FROM posts WHERE id = ?', [(int) $id]) ?? throw HttpError::notFound('Article introuvable.');
    $row = $postInput();
    Db::update('posts', $row + ['updated_at' => Util::now()], 'id = ?', [(int) $id]);
    if ($row['cover_url'] !== $old['cover_url']) {
        PostPage::forget($old['cover_url']);
    }
    return ['post' => Posts::full(Posts::find($id))];
});

$router->delete('/admin/posts/{id}', static function (string $id): array {
    Auth::requireAdmin();
    $cover = Db::val('SELECT cover_url FROM posts WHERE id = ?', [(int) $id]);
    Db::exec('DELETE FROM posts WHERE id = ?', [(int) $id]);
    PostPage::forget($cover ?: null);
    return ['ok' => true];
});

$router->post('/admin/uploads', static function (): array {
    Auth::requireAdmin();
    return Http::created(['url' => Uploads::storeImage($_FILES['file'] ?? [])]);
});

// ---- Links ("Liens" and "Boutique") -----------------------------------------
// Two pages made of the same links, told apart by "section" (absent = liens).

$resourceSection = static function (mixed $section): string {
    $section ??= 'liens';
    if (!in_array($section, ['liens', 'boutique'], true)) {
        throw new HttpError(422, 'Rubrique inconnue.');
    }
    return $section;
};

$resourceShape = static fn(array $r): array => [
    'id' => (int) $r['id'],
    'title' => $r['title'],
    'url' => $r['url'],
    'description' => $r['description'] ?? '',
    'title_en' => $r['title_en'] ?? '',
    'description_en' => $r['description_en'] ?? '',
    'image' => $r['image_url'],
    'created_at' => Util::iso($r['created_at']),
];

// The order set by the admins; links with the same position (never reordered) show newest first.
$router->get('/resources', static fn(): array => [
    'resources' => array_map($resourceShape, Db::all('SELECT * FROM resources WHERE section = ? ORDER BY position, created_at DESC, id DESC', [$resourceSection($_GET['section'] ?? null)])),
]);

/** The fields of a link. "image" is optional: absent = unchanged, null = none, otherwise a tile made by /admin/resources/preview. */
$resourceInput = static function (): array {
    $in = Http::input();
    $v = new V($in);
    $row = [
        'title' => $v->str('title', 1, 200),
        'url' => $v->url('url'),
        'description' => $v->str('description', 0, 1000, false),
    ];
    foreach (['title_en' => 200, 'description_en' => 1000] as $name => $max) {
        if (array_key_exists($name, $in)) {
            $row[$name] = $v->str($name, 0, $max, false) ?: null;
        }
    }
    $v->check();
    if (array_key_exists('image', $in)) {
        $row['image_url'] = $in['image'] === null ? null : LinkPreviews::store($in['image']);
    }
    return $row;
};

/** Makes a preview image from the site at "url" or from an uploaded file. It is only stored when the link is saved. */
$router->post('/admin/resources/preview', static function (): array {
    Auth::requireAdmin();
    if (isset($_FILES['file'])) {
        return ['image' => Images::toDataUrl(LinkPreviews::fromUpload($_FILES['file']))];
    }
    $v = new V(Http::input());
    $url = $v->url('url');
    $v->check();
    return ['image' => Images::toDataUrl(LinkPreviews::fromSite($url))];
});

$router->post('/admin/resources', static function () use ($resourceInput, $resourceShape, $resourceSection): array {
    $admin = Auth::requireAdmin();
    $section = $resourceSection(Http::input()['section'] ?? null);
    $row = $resourceInput();
    // A new link goes to the top of the list.
    $top = (int) (Db::val('SELECT MIN(position) FROM resources WHERE section = ?', [$section]) ?? 1) - 1;
    $id = Db::insert('resources', $row + ['section' => $section, 'position' => $top, 'created_by' => $admin['id'], 'created_at' => Util::now(), 'updated_at' => Util::now()]);
    return Http::created(['resource' => $resourceShape(Db::one('SELECT * FROM resources WHERE id = ?', [$id]))]);
});

// Declared before /admin/resources/{id}, which would otherwise take "order" for an id.
$router->put('/admin/resources/order', static function () use ($resourceSection): array {
    Auth::requireAdmin();
    $in = Http::input();
    Order::save('resources', $in['ids'] ?? null, 'La liste des liens a changé entre-temps. Rechargez la page, puis recommencez.', $resourceSection($in['section'] ?? null));
    return ['ok' => true];
});

$router->put('/admin/resources/{id}', static function (string $id) use ($resourceInput, $resourceShape): array {
    Auth::requireAdmin();
    $old = Db::one('SELECT image_url FROM resources WHERE id = ?', [(int) $id]);
    if (!$old) {
        throw HttpError::notFound('Lien introuvable.');
    }
    $row = $resourceInput();
    Db::update('resources', $row + ['updated_at' => Util::now()], 'id = ?', [(int) $id]);
    if (array_key_exists('image_url', $row) && $old['image_url']) {
        Uploads::delete($old['image_url']);
    }
    return ['resource' => $resourceShape(Db::one('SELECT * FROM resources WHERE id = ?', [(int) $id]))];
});

$router->delete('/admin/resources/{id}', static function (string $id): array {
    Auth::requireAdmin();
    $image = Db::val('SELECT image_url FROM resources WHERE id = ?', [(int) $id]);
    Db::exec('DELETE FROM resources WHERE id = ?', [(int) $id]);
    if ($image) {
        Uploads::delete($image);
    }
    return ['ok' => true];
});
