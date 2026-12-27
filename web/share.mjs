// What social networks show when a page of the menu is shared: a title, a sentence and a picture.
// They do not run JavaScript, so each page needs its own HTML file: the build writes dist/partage/<page>.html,
// a copy of index.html with its own tags, and public/.htaccess serves it at /<page>.
// The pictures (public/partage/<page>.jpg, 1200 x 630) are made by share-pictures.mjs from the same list.
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://www.libertarien.net/';
export const NAME = 'Mouvement des Libertariens';

// The names must match the rule in public/.htaccess.
export const PAGES = {
  accueil: { eyebrow: NAME, title: 'Le phare des libertariens francophones', text: 'Un cadre clair et de référence pour la doctrine de la Liberté : manifeste, wiki, blog et questionnaires.' },
  conversations: { eyebrow: 'Conversations simulées', title: 'Conversations', text: 'Une affirmation qui dérange, un aimable bot, et vos objections.' },
  librairie: { eyebrow: 'À lire', title: 'Librairie', text: 'Des classiques et de quoi réfléchir, en français et en anglais.' },
  blog: { eyebrow: 'Articles', title: 'Blog', text: 'Analyses, lectures et nouvelles du mouvement.' },
  wiki: { eyebrow: 'Ressources', title: 'Wiki', text: 'Les notions clés de la pensée libertarienne, reliées entre elles.' },
  memes: { eyebrow: 'Galerie', title: 'Mèmes Libres', text: 'Des images à partager sans modération pour faire circuler les idées de liberté.' },
  liens: { eyebrow: 'Ressources', title: 'Liens', text: 'Une sélection de sites pour approfondir le droit naturel et l’économie autrichienne.' },
  boutique: { eyebrow: 'À offrir, à porter, à lire', title: 'Boutique', text: 'Livres, magazine et objets pour faire circuler les idées de liberté.' },
  membres: { eyebrow: 'Annuaire', title: 'Membres', text: 'Les membres qui ont choisi de rendre leur profil public, avec leur niveau dans chaque domaine.' },
  questionnaire: { eyebrow: 'Certification', title: 'Questionnaires', text: 'Deux domaines, deux niveaux : Droit Naturel et École Autrichienne.' },
  adherer: { eyebrow: 'Candidature', title: 'Adhérer au mouvement', text: 'Présentez-vous et dites ce qui vous amène.' },
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The tags of a page. The home page's file also serves every other page of the app: it must not claim an address. Articles get their own tags from api/lib/PostPage.php. */
function tags(page, site) {
  const { title, text } = PAGES[page], image = `${site}partage/${page}.jpg`, full = page === 'accueil' ? NAME : title;
  const rows = [['og:type', 'website'], ['og:locale', 'fr_FR'], ['og:site_name', NAME], ['og:title', full], ['og:description', page === 'accueil' ? `${title}. ${text}` : text],
    ...(page === 'accueil' ? [] : [['og:url', site + page]]),
    ['og:image', image], ['og:image:type', 'image/jpeg'], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', `${NAME} : ${title}`]];
  return [...rows.map(([k, v]) => `    <meta property="${k}" content="${esc(v)}" />`), '    <meta name="twitter:card" content="summary_large_image" />'].join('\n');
}

/** index.html as built → { 'index.html': …, 'partage/blog.html': …, … } */
export function sharePages(html, base = '/') {
  const site = new URL(base, SITE).href, out = {};
  if (html.split('</title>').length !== 2 || !/<meta name="description" content="[^"]*" \/>/.test(html)) throw new Error('index.html: title or description not found');
  for (const page of Object.keys(PAGES)) {
    const { title, text } = PAGES[page];
    let t = html.replace('</title>', () => `</title>\n${tags(page, site)}`);
    if (page !== 'accueil') t = t.replace(/<title>[^<]*/, () => `<title>${esc(title)} · ${NAME}`).replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(text));
    out[page === 'accueil' ? 'index.html' : `partage/${page}.html`] = t;
  }
  return out;
}

/** Vite plugin: rewrites dist/index.html and adds one file per page, once the build is written. */
export default function sharePlugin() {
  let dir, base;
  return {
    name: 'mdl-share', apply: 'build',
    configResolved(c) { dir = path.resolve(c.root, c.build.outDir); base = c.base; },
    closeBundle() {
      fs.mkdirSync(path.join(dir, 'partage'), { recursive: true });
      const pages = sharePages(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), base);
      for (const page of Object.keys(PAGES)) if (!fs.existsSync(path.join(dir, 'partage', `${page}.jpg`))) throw new Error(`public/partage/${page}.jpg is missing: run node share-pictures.mjs`);
      for (const [file, text] of Object.entries(pages)) fs.writeFileSync(path.join(dir, file), text);
    },
  };
}
