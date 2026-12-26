<?php
declare(strict_types=1);

/* Shown (with a 404) for an address that matches no published conversation. */
/** @var string $base the folder the site is served from, with its final slash */
$home = htmlspecialchars($base, ENT_QUOTES);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Conversation introuvable · Mouvement des Libertariens</title>
  <meta name="robots" content="noindex">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="<?= $home ?>favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="<?= $home ?>conversations/_page/conversation.css?v=3">
</head>
<body>
  <header class="site-header" data-barre-remplace>
    <div class="page site-header-row">
      <a class="brand" href="<?= $home ?>" aria-label="Mouvement des Libertariens, accueil">
        <img src="<?= $home ?>favicon.svg" width="36" height="36" alt="">
        <span>Mouvement<br class="br-xs"> des Libertariens</span>
      </a>
    </div>
  </header>
  <script src="<?= $home ?>conversations/_page/barre.js?v=4"></script>
  <main class="page page-narrow missing">
    <h1 class="display">Conversation introuvable</h1>
    <p class="lead">Cette adresse ne correspond à aucune conversation en ligne. Elle a peut-être été retirée.</p>
    <p class="actions"><a class="btn btn-primary btn-lg" href="<?= $home ?>conversations">Voir les conversations</a></p>
  </main>
</body>
</html>
