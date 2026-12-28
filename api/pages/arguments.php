<?php
declare(strict_types=1);

/*
  The conversations as text, for search engines, AI apps and visitors who prefer to read (see lib/Arguments.php and
  routes/flows.php). Without $flow, the list of all of them. No script is needed to read it.
*/
/** @var array|null $flow */
/** @var string $base the folder the site is served from, with its final slash */
$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
// SiteGround caches static files for a long time: change this number after editing arguments.css.
$v = 6;
$en = $flow && Flows::lang($flow['slug']) === 'en';
$t = static fn(string $fr, string $english): string => $en ? $english : $fr;
$page = $base . 'arguments';
$assets = $e($base . 'conversations/_page/');

if ($flow) {
    $config = json_decode($flow['config'], true) ?: [];
    $outline = Arguments::outline($config);
    $twin = Flows::twin($flow['slug']);
    $twin = $twin && $twin['published'] ? $twin : null;
    $title = $flow['title'];
    $heading = $t('Les arguments : ', 'The arguments: ') . $title;
    $description = Flows::presentation($config)['summary'];
    $address = Util::url(Arguments::pageOf($flow['slug']));
    $playUrl = Flows::hasOwnPage($flow) ? $flow['url'] : $base . 'conversations/' . $flow['slug'];
} else {
    $topics = static fn(array $config): array => ['topics' => Arguments::topics($config)];
    $lists = array_filter(['fr' => Flows::menu('fr', $topics), 'en' => Flows::menu('en', $topics)]);
    $heading = $title = 'Les arguments libertariens';
    $description = 'Les thèses libertariennes, les objections courantes et les réponses, en texte intégral : État, impôt, démocratie, propriété, monnaie, écologie…';
    $address = Util::url('/arguments');
}
?>
<!DOCTYPE html>
<html lang="<?= $en ? 'en' : 'fr' ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?= $e($heading) ?> · Mouvement des Libertariens</title>
  <meta name="description" content="<?= $e($description) ?>">
<?php if ($flow && !$flow['published']): ?>
  <meta name="robots" content="noindex">
<?php endif ?>
  <link rel="canonical" href="<?= $e($address) ?>">
<?php if ($flow && $twin): ?>
  <link rel="alternate" hreflang="<?= $en ? 'en' : 'fr' ?>" href="<?= $e($address) ?>">
  <link rel="alternate" hreflang="<?= $en ? 'fr' : 'en' ?>" href="<?= $e(Util::url(Arguments::pageOf($twin['slug']))) ?>">
<?php endif ?>
  <meta property="og:type" content="website">
  <meta property="og:locale" content="<?= $en ? 'en_US' : 'fr_FR' ?>">
  <meta property="og:title" content="<?= $e($heading) ?>">
  <meta property="og:description" content="<?= $e($description) ?>">
  <meta property="og:url" content="<?= $e($address) ?>">
  <meta property="og:image" content="<?= $e($flow ? FlowPicture::url($flow) : Util::url('/partage/conversations.jpg')) ?>">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f3f5f8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e1317" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="<?= $e($base) ?>favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="<?= $assets ?>conversation.css?v=<?= $v ?>">
  <link rel="stylesheet" href="<?= $assets ?>arguments.css?v=<?= $v ?>">
</head>
<body>
  <a class="skip" href="#main"><?= $t('Aller au contenu', 'Skip to content') ?></a>
  <!-- Replaced by the bar of the site (web/barre.js), except without JavaScript -->
  <header class="site-header" data-barre-remplace>
    <div class="page site-header-row">
      <a class="brand" href="<?= $e($base) ?>" aria-label="Mouvement des Libertariens, accueil">
        <img src="<?= $e($base) ?>favicon.svg" width="36" height="36" alt="">
        <span>Mouvement<br class="br-xs"> des Libertariens</span>
      </a>
    </div>
  </header>
  <script src="<?= $e($base) ?>barre"></script>

  <main id="main" class="page page-narrow text">
<?php if (!$flow): ?>
    <p class="eyebrow">Mouvement des Libertariens</p>
    <h1><?= $e($title) ?></h1>
    <p class="lead">Chaque thèse défendue dans nos <a href="<?= $e($base) ?>conversations">conversations simulées</a>, avec les objections courantes et les réponses, en texte intégral. Ces pages défendent le point de vue des libertariens de la tradition de Murray Rothbard et de Hans-Hermann Hoppe.</p>

<?php foreach ($lists as $lang => $flows): ?>
<?php if ($lang === 'en'): ?>
    <h2 class="part" lang="en">In English</h2>
<?php endif ?>
<?php foreach ($flows as $f): ?>
    <article class="card entry"<?= $lang === 'en' ? ' lang="en"' : '' ?>>
      <h2><a href="<?= $e("$page/{$f['slug']}") ?>"><?= Arguments::html($f['title'], $lang === 'en') ?></a></h2>
<?php if ($f['author'] !== ''): ?>
      <p class="by"><?= Arguments::html($f['author'], $lang === 'en') ?></p>
<?php endif ?>
      <p><?= Arguments::html($f['summary'], $lang === 'en') ?></p>
      <ul class="topics">
<?php foreach ($f['topics'] as $topic): ?>
        <li><a href="<?= $e("$page/{$f['slug']}#{$topic['id']}") ?>"><?= Arguments::html($topic['label'], $lang === 'en') ?></a></li>
<?php endforeach ?>
      </ul>
    </article>
<?php endforeach ?>
<?php endforeach ?>
<?php else: ?>
    <p class="eyebrow"><a href="<?= $e($page) ?>"><?= $t('Les arguments libertariens', 'The libertarian arguments') ?></a></p>
    <h1><?= Arguments::html($title, $en) ?></h1>
    <p class="lead"><?= Arguments::html($description, $en) ?></p>
    <p class="note"><?= sprintf($t(
        'Texte intégral de notre <a href="%s">conversation simulée</a> : chaque question, les réponses possibles d’un visiteur et ce que nous lui répondons.',
        'Full text of our <a href="%s">simulated conversation</a>: each question, the answers a visitor can give, and what we reply.'
    ), $e($playUrl)) ?></p>
<?php if ($twin): ?>
    <p class="note"><a href="<?= $e("$page/{$twin['slug']}") ?>" lang="<?= $en ? 'fr' : 'en' ?>"><?= $en ? 'Lire en français' : 'Read in English' ?></a></p>
<?php endif ?>

<?php foreach ($outline['sections'] as $section): ?>
    <h2 class="part"><?= Arguments::html($section['label'], $en) ?></h2>
<?php foreach ($section['steps'] as $step): ?>
    <section id="<?= $e($step['id']) ?>">
      <h3><?= Arguments::html($step['label'], $en) ?></h3>
      <?= Arguments::blocks($step['say'], $en) ?>
<?php if ($step['ask'] !== ''): ?>
      <p class="ask"><?= Arguments::html($step['ask'], $en) ?></p>
<?php endif ?>
<?php if ($step['answers']): ?>
      <dl>
<?php foreach ($step['answers'] as $a): ?>
        <dt><span class="who"><?= $t('Visiteur&nbsp;:', 'Visitor:') ?></span> <?= Arguments::html($a['label'], $en) ?></dt>
        <dd><?php if ($a['reply']): ?><p class="who"><?= $t('Réponse&nbsp;:', 'Reply:') ?></p><?php endif ?><?= Arguments::blocks($a['reply'], $en) ?><?php if ($a['next']): ?><p class="next">→ <a href="#<?= $e($a['next']['id']) ?>"><?= Arguments::html($a['next']['label'], $en) ?></a></p><?php endif ?></dd>
<?php endforeach ?>
      </dl>
<?php endif ?>
    </section>
<?php endforeach ?>
<?php endforeach ?>

<?php if ($outline['more']): ?>
    <h2 class="part"><?= $t('Pour aller plus loin', 'Further reading') ?></h2>
    <?= Arguments::blocks($outline['more'], $en) ?>
<?php endif ?>
<?php foreach (is_array($config['meta']['about'] ?? null) ? $config['meta']['about'] : [] as $about): ?>
    <h2><?= Arguments::html((string) ($about['title'] ?? ''), $en) ?></h2>
    <?= Arguments::blocks(array_filter($about['say'] ?? [], static fn(array $b): bool => isset($b['text']) || isset($b['quote'])), $en) ?>
<?php endforeach ?>
    <p class="note"><a href="<?= $e($page) ?>"><?= $t('Tous les arguments', 'All the arguments') ?></a></p>
<?php endif ?>
  </main>
</body>
</html>
