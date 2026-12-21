<?php
declare(strict_types=1);

/** @var Router $router */

// ---- Conversation quizzes ("flows", see lib/Flows.php) ----------------------------

// Read by the quiz page itself (e.g. /TaxerVoler/), which falls back to its own conversation.json without it.
$router->get('/flows/{slug}', static function (string $slug): array {
    $flow = Flows::find($slug) ?? throw HttpError::notFound('Conversation introuvable.');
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

// Saves the script (and creates the flow when its slug is new: then "url" is required).
// Body: {config, url?, note?, base_revision?}. base_revision is the version the editor started from:
// if someone saved another one since, nothing is saved (409).
$router->put('/admin/flows/{slug}', static function (string $slug): array {
    $admin = Auth::requireAdmin();
    // Decoded with objects kept as objects, so that an empty {} in the script stays one.
    $in = json_decode((string) file_get_contents('php://input'), false);
    if (!$in instanceof stdClass || !property_exists($in, 'config')) {
        throw new HttpError(400, 'Requête invalide.');
    }
    $existing = Flows::find($slug);
    if ($existing && isset($in->base_revision) && (int) $in->base_revision !== Flows::adminView($existing)['revision']) {
        throw HttpError::conflict('Quelqu\'un a enregistré cette conversation entre-temps. Exportez vos modifications en JSON, rechargez la page, puis réimportez-les.');
    }
    $url = isset($in->url) && is_string($in->url) ? $in->url : null;
    $note = isset($in->note) && is_string($in->note) ? trim($in->note) : '';
    [$flow, $warnings] = Flows::save($slug, $in->config, $url, (int) $admin['id'], $note);
    return ['flow' => Flows::adminView($flow), 'warnings' => $warnings];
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
