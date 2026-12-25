<?php
declare(strict_types=1);

/** @var Router $router */

// Gestion > Sauvegardes. Archives hold members' addresses and password hashes: administrators only, and every use is logged.
$log = static function (array $user, string $action, string $id): void {
    Log::write('backups.log', gmdate('c') . " user {$user['id']} $action $id\n");
};

$router->get('/admin/backups', static function (): array {
    Auth::requireAdmin();
    return ['backups' => Backup::list(), 'can_be_complete' => Backup::canBeComplete()];
});

$router->post('/admin/backups', static function () use ($log): array {
    $user = Auth::requireAdmin();
    $v = new V(Http::input());
    $kind = $v->in('kind', ['complete', 'donnees']);
    $v->check();
    $id = Backup::create($kind);
    $log($user, 'created', $id);
    Backup::keepOnly($id);
    return Http::created(['backup' => Backup::describe($id)]);
});

$router->post('/admin/backups/upload', static function () use ($log): array {
    $user = Auth::requireAdmin();
    $in = Http::input();
    $result = Backup::receive((string) ($in['upload'] ?? ''), (int) ($in['offset'] ?? -1), (int) ($in['total'] ?? 0), $_FILES['piece'] ?? []);
    if (isset($result['backup'])) {
        $id = $result['backup']['id'];
        $log($user, 'imported', $id);
        try {
            Restore::preview($id, $user);
            Backup::keepOnly($id);
        } catch (HttpError) {
            // It can't be restored (the page says why when it opens it): the backup already there stays.
        }
    }
    return $result;
});

$router->get('/admin/backups/{id}', static function (string $id): array {
    return Restore::preview($id, Auth::requireAdmin());
});

// A plain link in the page, so that the browser downloads to disk instead of keeping hundreds of megabytes in memory.
$router->get('/admin/backups/{id}/download', static function (string $id) use ($log): string {
    $user = Auth::requireAdmin();
    Backup::path($id);
    $log($user, 'downloaded', $id);
    return Backup::send($id);
});

$router->post('/admin/backups/{id}/restore', static function (string $id) use ($log): array {
    $user = Auth::requireAdmin();
    Throttle::hit("restore:{$user['id']}", 10, 900);
    if (!password_verify((string) (Http::input()['password'] ?? ''), $user['password_hash'])) {
        throw new HttpError(422, 'Mot de passe incorrect.', ['password' => 'Mot de passe incorrect.']);
    }
    $log($user, 'restoring', $id);
    $result = Restore::run($id, $user);
    $log($user, 'restored', $id);
    return $result;
});

$router->delete('/admin/backups/{id}', static function (string $id) use ($log): array {
    $user = Auth::requireAdmin();
    Backup::delete($id);
    $log($user, 'deleted', $id);
    return ['ok' => true];
});
