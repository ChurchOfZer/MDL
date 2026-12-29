/*
 * « Demandez à votre IA »: the visitor's question goes to the AI app of their choice, with the addresses of our texts
 * (/arguments, written by the API: see api/lib/Arguments.php). Nothing is sent to this site.
 */

/** Apps that open with the question already written when it is given in their address. */
export const APPS = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/?q=' },
  { name: 'Claude', url: 'https://claude.ai/new?q=' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/search?q=' },
  { name: 'Grok', url: 'https://grok.com/?q=' },
  { name: 'Le Chat', url: 'https://chat.mistral.ai/chat?q=' },
];

export const EXAMPLES = {
  fr: ['Sans État, qui construirait les routes ?', 'En quoi l’impôt serait-il du vol ?', 'Et les pauvres, dans tout ça ?'],
  en: ['Without the state, who would build the roads?', 'Why would taxation be theft?', 'And what about the poor?'],
};

// Words that say nothing about the subject.
const COMMON = new Set(('avec avoir alors aussi autre autres aucun avant apres bien cela celle celui cette comme comment contre dans depuis donc elle elles encore entre etre '
  + 'exemple faire fait faut fois font leur leurs libertarien libertariens libertarienne mais meme moins monde notre nous parce peut peuvent plus plusieurs pour pourquoi pourrait '
  + 'quand quel quelle quelles quels quelque quoi sans sauf selon sera serait seraient sont sous tous tout toute toutes tres trop vers veut veulent voir votre vous vraiment '
  + 'argument arguments objection objections question avis exactement chose choses quelqu personne '
  + 'about after also always because been before being could does doing done even every from have here into just know libertarian libertarians like made make many more most much must never only other '
  + 'over people really same should some such than that their them then there these they thing things think this those very want well were what when where which while whose will with without would your').split(' '));

/** The words of a text, without accents nor plural: « Les impôts » → ['impot']. */
export function words(text) {
  const plain = String(text ?? '').replace(/œ/gi, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return [...new Set((plain.match(/[a-z]{4,}/g) || []).filter((w) => !COMMON.has(w)).map((w) => w.replace(/(aux|s|x)$/, (e) => (e === 'aux' ? 'al' : ''))))];
}

// « taxer » and « taxation », « voler » and « vol »: the same beginning, and endings of a few letters.
const same = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  return a === b || (i >= 5 && Math.max(a.length, b.length) - i <= 4) || (i >= 4 && Math.max(a.length, b.length) - i <= 2);
};

/**
 * The texts that seem to deal with a question, best first, two at most (none is fine: the list of all is always given).
 * texts: [{ slug, title, words: { word: number of uses } }], from GET /api/arguments/mots.
 */
export function related(question, texts) {
  const asked = words(question);
  if (!asked.length) return [];
  const uses = texts.map((t) => {
    const title = words(t.title), list = Object.entries(t.words).map(([w, n]) => [words(w)[0], n]).filter(([w]) => w);
    return asked.map((a) => list.reduce((s, [w, n]) => s + (same(w, a) ? n : 0), 0) + (title.some((w) => same(w, a)) ? 30 : 0));
  });
  // A word used in few texts says more than one used in most of them.
  const weight = asked.map((_, i) => Math.log((1 + texts.length) / (1 + uses.filter((u) => u[i]).length)));
  return texts
    .map((text, k) => ({ text, score: uses[k].reduce((s, n, i) => s + weight[i] * Math.log2(1 + n), 0) }))
    .filter((t) => t.score > 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .filter((t, i, all) => i === 0 || t.score >= all[0].score * 0.6)
    .map((t) => t.text);
}

/** What the AI app receives. site: the address of this site, with its final slash. */
export function promptFor(question, texts, site, lang = 'fr') {
  const pages = related(question, texts).map((f) => `- ${f.title.replace(/\u00ad/g, '')}${lang === 'en' ? '' : ' '}: ${site}arguments/${f.slug}`);
  if (lang === 'en') {
    return [
      'Answer my question as a libertarian in the tradition of Murray Rothbard and Hans-Hermann Hoppe would (natural law, Austrian school).',
      '',
      'Before you answer, open these pages of the Mouvement des Libertariens and build on their arguments:',
      ...pages,
      `- ${pages.length ? 'All the arguments' : 'The list of all the arguments, then those that bear on my question'} (the English versions are at the end of the list): ${site}arguments`,
      '',
      'Give the addresses of the pages you used, and point out what you add yourself.',
      '',
      `My question: ${question.trim()}`,
    ].join('\n');
  }
  return [
    'Réponds à ma question comme le ferait un libertarien de la tradition de Murray Rothbard et de Hans-Hermann Hoppe (droit naturel, école autrichienne).',
    '',
    'Avant de répondre, ouvre ces pages du Mouvement des Libertariens et appuie-toi sur leurs arguments :',
    ...pages,
    `- ${pages.length ? 'Tous les arguments' : 'La liste de tous les arguments, puis celles qui concernent ma question'} : ${site}arguments`,
    '',
    'Donne les adresses des pages utilisées, et signale ce que tu ajoutes toi-même.',
    '',
    `Ma question : ${question.trim()}`,
  ].join('\n');
}
