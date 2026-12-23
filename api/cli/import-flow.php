<?php
declare(strict_types=1);

// Creates or replaces a conversation quiz from a JSON file (the previous script stays in its history).
// Usage:  php api/cli/import-flow.php <slug> <file.json> [--url=/TaxerVoler/] [--draft] [--if-missing]
//   --url         address of the page that shows it, when it has its own (otherwise: /conversations/<slug>)
//   --draft       a new conversation with the automatic page starts as a draft instead of going online
//   --if-missing  do nothing when the conversation already exists (safe to run at every deploy)
if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/lib/bootstrap.php';

$args = array_slice($argv, 1);
$opts = [];
$pos = [];
foreach ($args as $a) {
    if (preg_match('/^--([a-z-]+)(?:=(.*))?$/', $a, $m)) {
        $opts[$m[1]] = $m[2] ?? true;
    } else {
        $pos[] = $a;
    }
}
if (count($pos) !== 2) {
    fwrite(STDERR, "Usage: php api/cli/import-flow.php <slug> <file.json> [--url=/TaxerVoler/] [--draft] [--if-missing]\n");
    exit(1);
}
[$slug, $file] = $pos;
if (isset($opts['if-missing']) && Flows::find($slug)) {
    echo "Conversation $slug already exists. Nothing to do.\n";
    exit(0);
}
$raw = @file_get_contents($file);
if ($raw === false) {
    fwrite(STDERR, "Cannot read $file\n");
    exit(1);
}
$config = json_decode($raw, false);
if ($config === null) {
    fwrite(STDERR, "$file is not valid JSON: " . json_last_error_msg() . "\n");
    exit(1);
}
try {
    [$flow, $warnings] = Flows::save($slug, $config, is_string($opts['url'] ?? null) ? $opts['url'] : null, null, 'Importé depuis ' . basename($file), !isset($opts['draft']));
} catch (HttpError $e) {
    fwrite(STDERR, $e->getMessage() . "\n" . implode("\n", $e->fields) . "\n");
    exit(1);
}
echo "Saved $slug ({$flow['title']}, shown at {$flow['url']}).\n";
foreach ($warnings as $w) {
    echo "Warning: $w\n";
}
