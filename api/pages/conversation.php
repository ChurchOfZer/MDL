<?php
declare(strict_types=1);

/*
  The automatic page of a conversation (see routes/flows.php). This is only the shell, with what search engines
  and shared links need; _page/conversation.js asks the API for the script and plays it.
*/
/** @var array $flow */
/** @var string $base the folder the site is served from, with its final slash */
$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
$title = $e($flow['title']);
$description = $e(Flows::description(json_decode($flow['config'], true)));
$address = $e(Util::url(Flows::pageOf($flow['slug'])));
$assets = $e($base . 'conversations/_page/');
// SiteGround caches static files for a long time: change this number after editing them.
$v = 7;
// The page speaks the language of the conversation, and links to its other version if there is one.
$en = Flows::lang($flow['slug']) === 'en';
$t = static fn(string $fr, string $english): string => $en ? $english : $fr;
$twin = Flows::twin($flow['slug']);
$twinUrl = $twin ? (Flows::hasOwnPage($twin) ? $twin['url'] : $base . 'conversations/' . $twin['slug']) : '';
?>
<!DOCTYPE html>
<html lang="<?= $en ? 'en' : 'fr' ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?= $title ?> · Mouvement des Libertariens</title>
<?php if ($description !== ''): ?>
  <meta name="description" content="<?= $description ?>">
  <meta property="og:description" content="<?= $description ?>">
<?php endif ?>
  <link rel="canonical" href="<?= $address ?>">
<?php if ($twin && $twin['published'] && $flow['published']): ?>
  <link rel="alternate" hreflang="<?= $en ? 'en' : 'fr' ?>" href="<?= $address ?>">
  <link rel="alternate" hreflang="<?= $en ? 'fr' : 'en' ?>" href="<?= $e(Util::url($twin['url'])) ?>">
<?php endif ?>
  <meta property="og:type" content="website">
  <meta property="og:locale" content="<?= $en ? 'en_US' : 'fr_FR' ?>">
  <meta property="og:title" content="<?= $title ?>">
  <meta property="og:url" content="<?= $address ?>">
  <meta property="og:image" content="<?= $e(FlowPicture::url($flow)) ?>">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="<?= $title ?>">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f3f5f8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e1317" media="(prefers-color-scheme: dark)">
  <!-- Where the script comes from (edited in Gestion › Conversations). -->
  <meta name="flow-slug" content="<?= $e($flow['slug']) ?>">
  <meta name="flow-api" content="<?= $e($base . 'api/flows/' . $flow['slug']) ?>">
  <link rel="icon" href="<?= $e($base) ?>favicon.svg" type="image/svg+xml">
  <link rel="preload" href="<?= $assets ?>fonts/ibm-plex-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="<?= $assets ?>fonts/bricolage-grotesque-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="<?= $assets ?>conversation.css?v=<?= $v ?>">
  <script src="<?= $assets ?>flow-engine.js?v=<?= $v ?>" defer></script>
  <script src="<?= $assets ?>conversation.js?v=<?= $v ?>" defer></script>
  <script src="<?= $e($base) ?>partager.js?v=1" defer></script>
<?php if ($flow['published']): // the AI app reads its text: not for a draft ?>
  <link rel="stylesheet" href="<?= $assets ?>votre-ia.css?v=<?= $v ?>">
  <script src="<?= $assets ?>votre-ia.js?v=<?= $v ?>" defer></script>
<?php endif ?>
</head>
<body>
  <a class="skip" href="#main"><?= $t('Aller au contenu', 'Skip to content') ?></a>

  <div class="preview-banner" id="preview-banner" hidden>
    <strong>Aperçu</strong> de la version en cours d'édition. Rien n'est enregistré, et votre vrai parcours n'est pas touché.
  </div>

<?php if (!$flow['published']): ?>
  <div class="preview-banner" id="draft-banner">
    <?= $t('<strong>Brouillon</strong> : seuls les administrateurs voient cette page.', '<strong>Draft</strong>: only administrators can see this page.') ?>
  </div>
<?php endif ?>

  <!-- Replaced by the bar of the site (web/barre.js), except without JavaScript or in the preview of Gestion -->
  <header class="site-header" data-barre-remplace>
    <div class="page site-header-row">
      <a class="brand" href="<?= $e($base) ?>" aria-label="Mouvement des Libertariens, accueil">
        <img src="<?= $e($base) ?>favicon.svg" width="36" height="36" alt="">
        <span>Mouvement<br class="br-xs"> des Libertariens</span>
      </a>
      <span class="header-tag" data-title><?= $title ?></span>
    </div>
  </header>
  <script src="<?= $e($base) ?>barre"></script>

  <!-- The conversation and where the visitor is in it: shown from the first question to the end -->
  <div class="quiz-bar" id="quiz-bar" hidden>
    <div class="page quiz-bar-row">
      <a class="quiz-bar-title" href="#" data-action="home" data-title><?= $title ?></a>
      <ol class="stages" id="stages" aria-label="<?= $t('Parties de la conversation', 'Parts of the conversation') ?>"></ol>
      <span class="quiz-bar-count" id="stage-count"></span>
<?php if ($twin): ?>
      <nav class="lang" aria-label="<?= $t('Langue', 'Language') ?>">
        <?= $en ? '<a href="' . $e($twinUrl) . '" lang="fr" hreflang="fr" title="Français" data-lang-switch="' . $e($twin['slug']) . '">Fr</a>' : '<span aria-current="true">Fr</span>' ?>

        <?= $en ? '<span aria-current="true">En</span>' : '<a href="' . $e($twinUrl) . '" lang="en" hreflang="en" title="English" data-lang-switch="' . $e($twin['slug']) . '">En</a>' ?>

      </nav>
<?php endif ?>
      <button type="button" class="btn btn-ghost btn-icon" data-action="restart" title="<?= $t('Recommencer depuis le début', 'Start again from the beginning') ?>">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>
        <span class="hide-sm"><?= $t('Recommencer', 'Start again') ?></span>
      </button>
    </div>
  </div>

  <main id="main">

    <!-- ============ Intro ============ -->
    <section class="view page intro" id="view-intro" aria-labelledby="intro-title">
      <div class="intro-text">
<?php if ($twin): ?>
        <nav class="lang lang-intro" aria-label="<?= $t('Langue', 'Language') ?>">
          <?= $en ? '<a href="' . $e($twinUrl) . '" lang="fr" hreflang="fr" title="Français" data-lang-switch="' . $e($twin['slug']) . '">Fr</a>' : '<span aria-current="true">Fr</span>' ?>

          <?= $en ? '<span aria-current="true">En</span>' : '<a href="' . $e($twinUrl) . '" lang="en" hreflang="en" title="English" data-lang-switch="' . $e($twin['slug']) . '">En</a>' ?>

        </nav>
<?php endif ?>
        <p class="eyebrow" id="intro-eyebrow" hidden></p>
        <h1 id="intro-title" class="display"><?= $title ?></h1>
        <p class="lead" id="intro-lead"><?= $description ?></p>
        <ul class="pills" id="intro-pills" aria-label="<?= $t('En bref', 'In short') ?>" hidden></ul>
        <div class="actions" id="intro-actions">
          <button type="button" class="btn btn-accent btn-lg" disabled><?= $t('Chargement…', 'Loading…') ?></button>
        </div>
<?php if ($flow['published']): ?>
        <mdl-partage class="share"></mdl-partage>
<?php endif ?>
        <noscript><p class="notice"><?= $t('Cette conversation a besoin de JavaScript pour fonctionner. Activez-le puis rechargez la page.', 'This conversation needs JavaScript. Turn it on, then reload the page.') ?> <a href="<?= $e($base . 'arguments/' . $flow['slug']) ?>"><?= $t('Ou lisez-en le texte.', 'Or read its text.') ?></a></p></noscript>
      </div>

      <aside class="side">
        <div class="card steps-card" role="group" aria-labelledby="how-title">
          <h2 id="how-title" class="steps-title"><?= $t('Comment ça marche', 'How it works') ?></h2>
          <ol class="steps" id="intro-how"></ol>
          <p class="steps-foot"><?= $t('Raccourcis clavier&nbsp;:', 'Keyboard shortcuts:') ?> <kbd>A</kbd>, <kbd>B</kbd>, <kbd>C</kbd>… <?= $t('ou', 'or') ?> <kbd>1</kbd>, <kbd>2</kbd>, <kbd>3</kbd>… <?= $t('pour répondre,', 'to answer,') ?> <kbd>←</kbd> <kbd>→</kbd> <?= $t('pour naviguer.', 'to move around.') ?></p>
        </div>
        <div class="card about" id="intro-about"></div>
      </aside>
    </section>

    <!-- ============ Conversation ============ -->
    <section class="view page page-narrow quiz" id="view-quiz" hidden>
      <div class="step" id="step" tabindex="-1" aria-labelledby="step-eyebrow">
        <p class="eyebrow" id="step-eyebrow"></p>
        <p class="you" id="step-you" hidden></p>
        <div class="say" id="step-say"></div>
        <h1 class="question-text" id="step-ask" hidden></h1>
        <div class="answers" id="answers" role="group"></div>
      </div>

      <div class="quiz-nav">
        <button type="button" class="btn btn-ghost" data-action="prev" id="btn-prev">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
          <?= $t('Précédente', 'Previous') ?>

        </button>
        <button type="button" class="btn btn-secondary" data-action="next" id="btn-next">
          <?= $t('Suivante', 'Next') ?>

          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </button>
      </div>

      <nav class="trail" id="trail" aria-labelledby="trail-title" hidden>
        <h2 class="trail-title" id="trail-title"><?= $t('Votre parcours', 'Your path') ?></h2>
        <p class="trail-help"><?= $t('Cliquez sur une réponse pour revenir à cette question et en choisir une autre.', 'Click an answer to go back to that question and choose another one.') ?></p>
        <ol class="trail-list" id="trail-list"></ol>
      </nav>
    </section>

    <!-- ============ End ============ -->
    <section class="view page page-narrow result" id="view-end" hidden aria-labelledby="end-title">
      <div class="card result-card">
        <div class="result-head">
          <p class="eyebrow eyebrow-on-dark" id="end-eyebrow"><?= $t('Fin de la conversation', 'End of the conversation') ?></p>
          <h1 id="end-title" class="result-title" tabindex="-1"></h1>
        </div>
        <div class="flame-rule"></div>
        <div class="result-body">
          <p class="you" id="end-you" hidden></p>
          <div class="say" id="end-say"></div>
          <?php if ($flow['published']): ?><mdl-partage centre class="share"></mdl-partage><?php endif ?>
          <div class="result-actions">
            <button type="button" class="btn btn-secondary" data-action="prev">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
              <?= $t('Revenir en arrière', 'Go back') ?>

            </button>
            <button type="button" class="btn btn-primary" data-action="restart">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>
              <?= $t('Recommencer', 'Start again') ?>

            </button>
          </div>
        </div>
      </div>

<?php if ($flow['published']): ?>
      <mdl-votre-ia slug="<?= $e($flow['slug']) ?>" titre="<?= $title ?>"></mdl-votre-ia>

<?php endif ?>
      <a class="card link-card" id="end-next" href="#" hidden>
        <span class="link-card-text">
          <span class="eyebrow" id="end-next-eyebrow"><?= $t('Et maintenant', 'What next') ?></span>
          <span class="link-card-title" id="end-next-title"></span>
        </span>
        <svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </a>

      <nav class="trail card" aria-labelledby="end-trail-title">
        <h2 class="trail-title" id="end-trail-title"><?= $t('Votre parcours', 'Your path') ?></h2>
        <p class="trail-help"><?= $t('Cliquez sur une réponse pour y revenir et explorer une autre piste.', 'Click an answer to go back to it and explore another line of thought.') ?></p>
        <ol class="trail-list" id="end-trail-list"></ol>
      </nav>
    </section>

  </main>

  <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
</body>
</html>
