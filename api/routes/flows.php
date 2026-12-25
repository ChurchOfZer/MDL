<?php
declare(strict_types=1);

/** @var Router $router */

// ---- Conversation quizzes ("flows", see lib/Flows.php) ----------------------------

// The automatic page of a conversation. Outside /api: the site's .htaccess sends /conversations/{slug} here
// (Vite's proxy does it in development). Its styles and scripts are in web/public/conversations/_page/.
$router->get('/conversations/{slug}', static function (string $slug): string {
    $flow = Flows::visible($slug);
    if ($flow && Flows::hasOwnPage($flow)) {
        header('Location: ' . $flow['url'], true, 302);
        return Http::SENT;
    }
    // The folder the site is served from, "/" or e.g. "/libertarien.net/".
    $base = preg_replace('#(api/)?conversations/[^/]*/?$#', '', parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
    http_response_code($flow ? 200 : 404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    require dirname(__DIR__) . '/pages/' . ($flow ? 'conversation.php' : 'conversation-missing.php');
    return Http::SENT;
});

// The « Conversations » menu of the top bar (Layout.jsx, and barre.js in Naufrages and TaxerVoler): published ones only.
$router->get('/flows', static fn(): array => ['flows' => Flows::menu()]);

// Read by the quiz page itself. A page of its own (e.g. /TaxerVoler/) falls back to its conversation.json without it.
$router->get('/flows/{slug}', static function (string $slug): array {
    $flow = Flows::visible($slug) ?? throw HttpError::notFound('Conversation introuvable.');
    return ['flow' => Flows::publicView($flow)];
});

$router->get('/admin/flows', static function (): array {
    Auth::requireAdmin();
    return ['flows' => Flows::list()];
});

$router->get('/admin/flows/{slug}', static function (string $slug): array {
    Auth::requireAdmin();
    $flow = Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.');
    return ['flow' => Flows::adminView($flow), 'warnings' => Flows::check(json_decode($flow['config'], true))[1]];
});

// Saves the script (and creates the flow when its slug is new, as a draft unless it has a page of its own: "url").
// Body: {config, url?, note?, base_revision?, create?}. With "create", an existing slug is refused. base_revision is the version the editor started from:
// if someone saved another one since, nothing is saved (409).
$router->put('/admin/flows/{slug}', static function (string $slug): array {
    $admin = Auth::requireAdmin();
    // Decoded with objects kept as objects, so that an empty {} in the script stays one.
    $in = json_decode((string) file_get_contents('php://input'), false);
    if (!$in instanceof stdClass || !property_exists($in, 'config')) {
        throw new HttpError(400, 'Requête invalide.');
    }
    $existing = Flows::find($slug);
    if ($existing && !empty($in->create)) {
        throw new HttpError(409, 'Une conversation porte déjà cet identifiant.', ['slug' => 'Cet identifiant est déjà pris.']);
    }
    if ($existing && isset($in->base_revision) && (int) $in->base_revision !== Flows::adminView($existing)['revision']) {
        throw HttpError::conflict('Quelqu\'un a enregistré cette conversation entre-temps. Exportez vos modifications en JSON, rechargez la page, puis réimportez-les.');
    }
    $url = isset($in->url) && is_string($in->url) ? $in->url : null;
    $note = isset($in->note) && is_string($in->note) ? trim($in->note) : '';
    [$flow, $warnings] = Flows::save($slug, $in->config, $url, (int) $admin['id'], $note, false);
    return ['flow' => Flows::adminView($flow), 'warnings' => $warnings];
});

$router->put('/admin/flows/{slug}/published', static function (string $slug): array {
    Auth::requireAdmin();
    $flow = Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.');
    $in = Http::input();
    if (!is_bool($in['published'] ?? null)) {
        throw new HttpError(422, 'Requête invalide.');
    }
    Flows::publish($flow, $in['published']);
    return ['published' => $in['published']];
});

$router->delete('/admin/flows/{slug}', static function (string $slug): array {
    Auth::requireAdmin();
    Flows::delete(Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.'));
    return ['ok' => true];
});

$router->get('/admin/flows/{slug}/revisions', static function (string $slug): array {
    Auth::requireAdmin();
    $flow = Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.');
    return ['revisions' => Flows::revisions($flow)];
});

$router->get('/admin/flows/{slug}/revisions/{id}', static function (string $slug, string $id): array {
    Auth::requireAdmin();
    $flow = Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.');
    return ['revision' => Flows::revision($flow, (int) $id) ?? throw HttpError::notFound('Version introuvable.')];
});
