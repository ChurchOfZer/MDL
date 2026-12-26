<?php
declare(strict_types=1);

// Gives a preview image to the links of the « Liens » and « Boutique » pages that have none, taken from the linked sites.
// Usage:  php api/cli/link-previews.php
if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/lib/bootstrap.php';

foreach (Db::all('SELECT id, title, url FROM resources WHERE image_url IS NULL ORDER BY position') as $link) {
    try {
        $image = LinkPreviews::keep(LinkPreviews::fromSite($link['url']));
        Db::update('resources', ['image_url' => $image], 'id = ?', [(int) $link['id']]);
        echo "{$link['title']}: $image\n";
    } catch (HttpError $e) {
        echo "{$link['title']}: {$e->getMessage()}\n";
    }
}
