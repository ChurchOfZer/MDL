/*
  Conversation quizzes ("flows"), edited in Gestion › Conversations.
  The format is described in flow-engine.js, in web/public/conversations/_page/ (and next to each page of its own, e.g. /TaxerVoler/).
  check() applies the same rules as that file and as api/lib/Flows.php: change the three together.
*/

export const STEP_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** Errors make a script unusable; warnings point to likely mistakes. */
export function check(config) {
  const errors = [];
  const warnings = [];
  if (!config || typeof config !== 'object') return { errors: ['La configuration est vide.'], warnings };
  const nodes = Array.isArray(config.nodes) ? config.nodes : [];
  if (!nodes.length) errors.push('Aucune étape.');
  const ids = new Set();
  for (const n of nodes) {
    if (!n || typeof n.id !== 'string' || !STEP_ID.test(n.id)) { errors.push(`Identifiant d'étape invalide : ${JSON.stringify(n && n.id)}.`); continue; }
    if (ids.has(n.id)) errors.push(`L'identifiant « ${n.id} » est utilisé deux fois.`);
    ids.add(n.id);
  }
  const stageIds = new Set((Array.isArray(config.stages) ? config.stages : []).map((s) => s && s.id));
  if (!ids.has(config.start)) errors.push(`L'étape de départ « ${config.start} » n'existe pas.`);
  const ref = (where, id) => { if (!ids.has(id)) errors.push(`${where} : l'étape « ${id} » n'existe pas.`); };
  const conds = (where, list) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) { errors.push(`${where} : conditions invalides.`); return; }
    for (const c of list) {
      if (c && typeof c.var === 'string' && c.var) continue;
      if (c && typeof c.visits === 'string') { ref(where, c.visits); continue; }
      errors.push(`${where} : condition invalide.`);
    }
  };
  const blocks = (where, list) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) { errors.push(`${where} : texte invalide.`); return; }
    list.forEach((b, i) => {
      if (!b || (typeof b.text !== 'string' && typeof b.quote !== 'string' && typeof b.image !== 'string')) errors.push(`${where}, bloc ${i + 1} : bloc vide ou invalide.`);
      else conds(`${where}, bloc ${i + 1}`, b.if);
    });
  };
  for (const n of nodes) {
    if (!n || typeof n.id !== 'string') continue;
    const at = `Étape « ${n.id} »`;
    if (n.stage && !stageIds.has(n.stage)) warnings.push(`${at} : la partie « ${n.stage} » n'existe pas.`);
    blocks(at, n.say);
    blocks(`${at} (visites suivantes)`, n.sayAgain);
    if (n.next !== undefined) ref(`${at}, étape suivante`, n.next);
    for (const r of n.redirects || []) { ref(`${at}, renvoi`, r && r.go); conds(`${at}, renvoi`, r && r.if); }
    const choiceIds = new Set();
    for (const c of n.choices || []) {
      if (!c || typeof c.id !== 'string' || !c.id) { errors.push(`${at} : une réponse n'a pas d'identifiant.`); continue; }
      const cat = `${at}, réponse « ${c.id} »`;
      if (choiceIds.has(c.id)) errors.push(`${at} : la réponse « ${c.id} » existe deux fois.`);
      choiceIds.add(c.id);
      if (!String(c.label || '').trim()) errors.push(`${cat} : texte manquant.`);
      ref(cat, c.next);
      conds(cat, c.if);
      blocks(cat, c.reply);
    }
    if (!n.end && !(n.choices || []).length && n.next === undefined) warnings.push(`${at} : aucune réponse ni étape suivante, la conversation s'y arrête sans fin prévue.`);
  }
  if (!nodes.some((n) => n && n.end)) errors.push('Aucune étape de fin.');
  if (!errors.length) {
    // Reachability, ignoring conditions.
    const seen = new Set([config.start]);
    const queue = [config.start];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    while (queue.length) {
      const n = byId.get(queue.shift());
      const out = [...(n.choices || []).map((c) => c.next), n.next, ...(n.redirects || []).map((r) => r.go)];
      for (const id of out) if (id && !seen.has(id)) { seen.add(id); queue.push(id); }
    }
    for (const n of nodes) if (!seen.has(n.id)) warnings.push(`Étape « ${n.id} » : aucune réponse n'y mène.`);
  }
  return { errors, warnings };
}

/** The step a check message is about ("Étape « vol », réponse …" → "vol"), or null. */
export function stepOfMessage(message) {
  const m = /^(?:Étape|L'identifiant) « ([^»]+) »/.exec(message);
  return m ? m[1] : null;
}

/** "Taxer, c'est *voler* ?" → "Taxer, c'est voler ?" */
export const plain = (s) => String(s || '').replace(/\*\*|\*|_/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();

/** A step or answer id made from a text: "Le vol légal" → "le-vol-legal", unique among `taken`. */
export function makeId(text, taken, fallback = 'etape') {
  const base = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || fallback;
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  return id;
}

/** Every place that leads to a step: answers, "next" ways on, redirects and visit conditions. */
export function referencesTo(config, id) {
  const out = [];
  const condsUse = (list) => Array.isArray(list) && list.some((c) => c && c.visits === id);
  const blocksUse = (list) => Array.isArray(list) && list.some((b) => b && condsUse(b.if));
  if (config.start === id) out.push({ kind: 'start', text: 'Étape de départ' });
  for (const n of config.nodes || []) {
    if (n.next === id) out.push({ kind: 'next', step: n.id, text: `« ${n.label || n.id} » : étape suivante par défaut` });
    (n.redirects || []).forEach((r, i) => { if (r.go === id) out.push({ kind: 'redirect', step: n.id, text: `« ${n.label || n.id} » : renvoi ${i + 1}` }); });
    for (const c of n.choices || []) {
      if (c.next === id) out.push({ kind: 'choice', step: n.id, choice: c.id, text: `« ${n.label || n.id} » : réponse « ${plain(c.label).slice(0, 70)} »` });
      else if (condsUse(c.if) || blocksUse(c.reply)) out.push({ kind: 'condition', step: n.id, choice: c.id, text: `« ${n.label || n.id} » : condition de la réponse « ${plain(c.label).slice(0, 50)} »` });
    }
    if (blocksUse(n.say) || blocksUse(n.sayAgain) || (n.redirects || []).some((r) => condsUse(r.if))) out.push({ kind: 'condition', step: n.id, text: `« ${n.label || n.id} » : condition sur le nombre de visites` });
  }
  return out;
}

/** A copy of the config where step `from` is called `to` everywhere. */
export function renameStep(config, from, to) {
  const c = structuredClone(config);
  const fix = (v) => (v === from ? to : v);
  const conds = (list) => { if (Array.isArray(list)) for (const x of list) if (x && x.visits === from) x.visits = to; };
  const blocks = (list) => { if (Array.isArray(list)) for (const b of list) if (b) conds(b.if); };
  c.start = fix(c.start);
  for (const n of c.nodes || []) {
    n.id = fix(n.id);
    if (n.next !== undefined) n.next = fix(n.next);
    blocks(n.say);
    blocks(n.sayAgain);
    for (const r of n.redirects || []) { r.go = fix(r.go); conds(r.if); }
    for (const ch of n.choices || []) { ch.next = fix(ch.next); conds(ch.if); blocks(ch.reply); }
  }
  return c;
}

/** Variables named anywhere (set by an answer or tested by a condition), sorted. */
export function variablesOf(config) {
  const names = new Set();
  const conds = (list) => { if (Array.isArray(list)) for (const x of list) if (x && typeof x.var === 'string' && x.var) names.add(x.var); };
  const blocks = (list) => { if (Array.isArray(list)) for (const b of list) if (b) conds(b.if); };
  for (const n of config.nodes || []) {
    blocks(n.say);
    blocks(n.sayAgain);
    for (const r of n.redirects || []) conds(r.if);
    for (const ch of n.choices || []) {
      conds(ch.if);
      blocks(ch.reply);
      for (const k of Object.keys(ch.set || {})) names.add(k);
    }
  }
  return [...names].sort();
}

/** Steps in display order: by part (in the parts' order), then in file order. */
export function stepsByStage(config) {
  const stages = Array.isArray(config.stages) ? config.stages : [];
  const groups = stages.map((s) => ({ stage: s, steps: [] }));
  const other = { stage: null, steps: [] };
  for (const n of config.nodes || []) {
    const g = groups.find((x) => x.stage.id === n.stage) || other;
    g.steps.push(n);
  }
  return [...groups, other].filter((g) => g.steps.length || g.stage);
}

/** The script a new conversation starts from: a question, two answers and an end, to be rewritten. */
export function newScript(title) {
  return {
    format: 1,
    meta: {
      title,
      eyebrow: 'Conversation simulée',
      startLabel: 'Commencer la conversation',
      howTitle: 'Comment ça marche',
      how: [
        'Répondez à chaque question : la suite de la conversation dépend de vos réponses.',
        'Revenez en arrière à tout moment pour essayer une autre réponse.',
        'Votre parcours reste dans votre navigateur : vous pouvez faire une pause et reprendre plus tard.',
      ],
      endEyebrow: 'Fin de la conversation',
    },
    stages: [{ id: 'conversation', label: 'Conversation' }],
    start: 'debut',
    nodes: [
      {
        id: 'debut',
        label: 'Première question',
        stage: 'conversation',
        ask: 'Votre première question ?',
        choices: [
          { id: 'oui', label: 'Première réponse', next: 'fin' },
          { id: 'non', label: 'Deuxième réponse', next: 'fin' },
        ],
      },
      { id: 'fin', label: 'Fin', stage: 'conversation', end: true, title: 'Merci d\'avoir participé.', say: [{ text: 'Votre conclusion.' }, { text: 'Envie d\'aller plus loin ? Tous nos livres conseillés vous attendent dans la [Bibliothèque](/librairie).' }] },
    ],
  };
}

/** A copy of the config whose images written relative to its page (images/x.png) also work on another page of the site. */
export function withSiteImages(config, pageBase) {
  const c = structuredClone(config);
  const blocks = (list) => {
    if (!Array.isArray(list)) return;
    for (const b of list) {
      if (typeof b?.image !== 'string' || !b.image || /^(\/|[a-z][a-z0-9+.-]*:)/i.test(b.image)) continue;
      const url = new URL(b.image, pageBase);
      b.image = url.pathname + url.search;
    }
  };
  for (const n of c.nodes || []) {
    blocks(n.say);
    blocks(n.sayAgain);
    for (const ch of n.choices || []) blocks(ch.reply);
  }
  if (Array.isArray(c.meta?.about)) for (const a of c.meta.about) blocks(a?.say);
  return c;
}
