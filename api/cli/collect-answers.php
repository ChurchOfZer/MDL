<?php
declare(strict_types=1);

// Adds the answers of applicants, read in the mailbox of the site, to their applications, and tells the
// porte-parole and administrators by email. Run it every 15 minutes (Site Tools > Devs > Cron Jobs):
//   php ~/www/<site>/public_html/api/cli/collect-answers.php
// Says nothing when all is well, whether or not there was an answer.
if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/lib/bootstrap.php';

try {
    Applications::collectAnswers();
} catch (Throwable $e) {
    Log::error($e);
    fwrite(STDERR, "The mailbox could not be read: {$e->getMessage()}\n");
    exit(1);
}
