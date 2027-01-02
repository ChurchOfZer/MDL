// What social networks show when a page of the menu is shared: a title, a sentence and a picture.
// They do not run JavaScript, so each page needs its own HTML file: the build writes dist/partage/<page>.html,
// a copy of index.html with its own tags, and public/.htaccess serves it at /<page>.
// The pictures (public/partage/<page>.jpg, 1200 x 630) are made by share-pictures.mjs from the same list.
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://www.libertarien.net/';
export const NAME = 'Mouvement des Libertariens';

// The names must match the rule in public/.htaccess. photo: a picture of src/assets behind the title, with the line `over` under it; at: the part of it that is shown, from left to right.
// v: to raise when a picture already shared is redrawn, as the social networks keep what they have seen at an address.
export const PAGES = {
  accueil: { eyebrow: NAME, title: 'Le phare des libertariens francophones', text: 'Un cadre clair et de référence pour la doctrine de la Liberté : manifeste, blog, conversations et bibliothèque.', whole: 'accueil.webp', v: 2 },
  commencer: { eyebrow: 'Trois parcours', title: 'Par où commencer\u00A0?', text: 'Curieux, sceptique ou déjà convaincu : un chemin en quatre étapes pour chacun.' },
  civilisation: { eyebrow: 'Paix et prospérité', title: 'Civilisation', text: 'Lois, écoles, routes, secours : ce que les hommes bâtissent sans l’État, en 29 exemples.', photo: 'civilisation.webp', over: 'Ce que les hommes bâtissent sans l’État', v: 2 },
  conversations: { eyebrow: 'Conversations simulées', title: 'Conversations', text: 'Une affirmation qui dérange, un aimable bot, et vos objections.', photo: 'conversations.webp', at: '34%', over: 'Un aimable bot et vos objections', v: 2 },
  librairie: { eyebrow: 'À lire', title: 'Bibliothèque', text: 'Des classiques et de quoi réfléchir, en téléchargement libre, en français et en anglais.', photo: 'librairie.webp', at: '80%', over: 'Des classiques en téléchargement libre', v: 3 },
  blog: { eyebrow: 'Articles', title: 'Blog', text: 'Analyses, lectures et nouvelles du mouvement.' },
  wiki: { eyebrow: 'Ressources', title: 'Wiki', text: 'Les notions clés de la pensée libertarienne, reliées entre elles.' },
  memes: { eyebrow: 'Galerie', title: 'Mèmes Libres', text: 'Des images à partager sans modération pour faire circuler les idées de liberté.' },
  liens: { eyebrow: 'Ressources', title: 'Liens', text: 'Une sélection de sites pour approfondir le droit naturel, l’économie autrichienne et tout simplement la vie civilisée.' },
  boutique: { eyebrow: 'À offrir, à porter, à lire', title: 'Boutique', text: 'Livres, magazine et objets pour faire circuler les idées de liberté.' },
  membres: { eyebrow: 'Annuaire', title: 'Membres', text: 'Les membres qui ont choisi de rendre leur profil public, avec leur niveau dans chaque domaine.' },
  questionnaire: { eyebrow: 'Certification', title: 'Questionnaires', text: 'Deux domaines, deux niveaux : Droit Naturel et École Autrichienne.' },
  adherer: { eyebrow: 'Candidature', title: 'Adhérer au mouvement', text: 'Présentez-vous et dites ce qui vous amène.' },
};

// The English versions, served at /en and /en/<page>. Their files and pictures are en.* and en-<page>.*.
export const PAGES_EN = {
  accueil: { eyebrow: NAME, title: 'The beacon of French-speaking libertarians', text: 'A clear framework of reference for the doctrine of Liberty: manifesto, blog, conversations and library.', whole: 'accueil-en.webp', v: 2 },
  commencer: { eyebrow: 'Three paths', title: 'Where to start', text: 'Curious, sceptical or already convinced: a path in four steps for each.' },
  civilisation: { eyebrow: 'Peace and prosperity', title: 'Civilization', text: 'Laws, schools, roads, rescue: what people build without the state, in 29 examples.', photo: 'civilisation.webp', over: 'What people build without the state', v: 2 },
  conversations: { eyebrow: 'Simulated conversations', title: 'Conversations', text: 'An unsettling claim, a friendly bot, and your objections.', photo: 'conversations.webp', at: '34%', over: 'A friendly bot and your objections', v: 2 },
  librairie: { eyebrow: 'To read', title: 'Library', text: 'Classics and food for thought, free to download, in French and in English.', photo: 'librairie.webp', at: '80%', over: 'Classics, free to download', v: 3 },
  blog: { eyebrow: 'Articles', title: 'Blog', text: 'Analysis, readings and news of the movement.' },
  memes: { eyebrow: 'Gallery', title: 'Free Memes', text: 'Images to share without moderation, to spread the ideas of liberty.' },
  liens: { eyebrow: 'Resources', title: 'Links', text: 'A selection of sites to go deeper into natural law, Austrian economics and, quite simply, civilised life.' },
  boutique: { eyebrow: 'To give, to wear, to read', title: 'Shop', text: 'Books, a magazine and items to spread the ideas of liberty.' },
};
/** The name of the files of an English page: 'accueil' → 'en', 'blog' → 'en-blog'. */
export const nameEn = (page) => (page === 'accueil' ? 'en' : `en-${page}`);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The tags of a page. The home page's file also serves every other page of the app: it must not claim an address. Articles get their own tags from api/lib/PostPage.php. */
function tags(page, site, en = false) {
  const { title, text, v } = (en ? PAGES_EN : PAGES)[page], image = `${site}partage/${en ? nameEn(page) : page}.jpg${v ? `?v=${v}` : ''}`, full = page === 'accueil' ? NAME : title;
  const path = page === 'accueil' ? '' : page, english = `${site}en${path && `/${path}`}`;
  const rows = [['og:type', 'website'], ['og:locale', en ? 'en_US' : 'fr_FR'], ['og:site_name', NAME], ['og:title', full], ['og:description', page === 'accueil' ? `${title}. ${text}` : text],
    ...(en ? [['og:url', english]] : path ? [['og:url', site + path]] : []),
    ['og:image', image], ['og:image:type', 'image/jpeg'], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', `${NAME}${en ? '' : ' '}: ${title}`]];
  const versions = PAGES_EN[page] && (en || path) ? [['fr', site + path], ['en', english]] : [];
  return [...rows.map(([k, v]) => `    <meta property="${k}" content="${esc(v)}" />`), ...versions.map(([l, u]) => `    <link rel="alternate" hreflang="${l}" href="${u}" />`), '    <meta name="twitter:card" content="summary_large_image" />'].join('\n');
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
  for (const page of Object.keys(PAGES_EN)) {
    const { title, text } = PAGES_EN[page], home = page === 'accueil';
    out[`partage/${nameEn(page)}.html`] = html.replace('<html lang="fr">', '<html lang="en">').replace(/<title>[^<]*<\/title>/, () => `<title>${home ? '' : `${esc(title)} · `}${NAME}</title>\n${tags(page, site, true)}`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(home ? `${title}. ${text}` : text));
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
      for (const page of [...Object.keys(PAGES), ...Object.keys(PAGES_EN).map(nameEn)]) if (!fs.existsSync(path.join(dir, 'partage', `${page}.jpg`))) throw new Error(`public/partage/${page}.jpg is missing: run node share-pictures.mjs`);
      for (const [file, text] of Object.entries(pages)) fs.writeFileSync(path.join(dir, file), text);
    },
  };
}
