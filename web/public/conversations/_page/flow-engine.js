/*
  Conversation engine: plays a conversation described by a JSON config (see conversation.json).
  No DOM here, so the same file runs in the page and in the tests (node tools/test-flow.js).

  A config has `start` (a step id) and `nodes` (the steps). A step shows text (`say`, or `sayAgain` on later
  visits), a question (`ask` / `askAgain`) and answers (`choices`). Choosing an answer shows its `reply`, stores
  its `set` variables and goes to its `next` step. A step's `next` is the way on when none of its answers is
  available (or it has none: a "Continuer" step). `redirects` send the visitor elsewhere on arrival, and `end`
  marks a last step.
  Conditions (`if` on answers, text blocks and redirects) are lists that must all hold:
    { "var": "x" }            variable x is set          { "var": "x", "not": true }   x is not set
    { "visits": "id", "min": 2, "max": 5 }  number of arrivals at step "id", this one included (min/max optional)
  An answer with `once` disappears after it was chosen. Text may use {{x}} for the value of variable x.

  The visitor's progress is just the list of answers chosen: every step is rebuilt by replaying that list, so
  going back, going forward again and changing an earlier answer need no other bookkeeping.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlowEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NEXT = '_next'; // id of the implicit "Continuer" answer of a step's own `next`
  const MAX_HOPS = 25;

  function create(config) {
    const nodes = new Map();
    for (const n of (config && Array.isArray(config.nodes) ? config.nodes : [])) {
      if (n && typeof n.id === 'string') nodes.set(n.id, n);
    }
    const stages = config && Array.isArray(config.stages) ? config.stages : [];

    const isSet = (v) => v !== undefined && v !== null && v !== false && v !== '';

    function holds(conditions, state) {
      if (!Array.isArray(conditions)) return true;
      return conditions.every((c) => {
        if (!c || typeof c !== 'object') return false;
        if (typeof c.var === 'string') return isSet(state.vars[c.var]) !== !!c.not;
        if (typeof c.visits === 'string') {
          const v = state.visits[c.visits] || 0;
          return (typeof c.min !== 'number' || v >= c.min) && (typeof c.max !== 'number' || v <= c.max);
        }
        return false;
      });
    }

    const copy = (s) => ({ ...s, visits: { ...s.visits }, vars: { ...s.vars }, taken: { ...s.taken } });

    // Arrive at a step: count the visit, then follow its redirects.
    function enter(state, id) {
      for (let hop = 0; hop < MAX_HOPS; hop++) {
        const node = nodes.get(id);
        state.nodeId = id;
        state.node = node || null;
        if (!node) { state.error = `Étape « ${id} » introuvable.`; return state; }
        state.visits[id] = (state.visits[id] || 0) + 1;
        const redirect = (node.redirects || []).find((r) => r && nodes.has(r.go) && holds(r.if, state));
        if (!redirect) return state;
        id = redirect.go;
      }
      state.error = 'Les renvois de cette étape tournent en rond.';
      state.node = null;
      return state;
    }

    function first() {
      return enter({ nodeId: null, node: null, visits: {}, vars: {}, taken: {}, via: null, error: null }, config.start);
    }

    // The answers the visitor can pick at this step, in order.
    function choices(state) {
      const node = state.node;
      if (!node || node.end) return [];
      const list = (node.choices || []).filter((c) => c && typeof c.id === 'string'
        && !(c.once && state.taken[`${node.id}/${c.id}`]) && holds(c.if, state));
      if (!list.length && typeof node.next === 'string') {
        list.push({ id: NEXT, label: node.nextLabel || 'Continuer', next: node.next });
      }
      return list;
    }

    // A step with no question and a single way on is shown as a "Continuer" button, not as an answer.
    const isContinue = (state) => !askOf(state) && choices(state).length === 1;

    function choose(state, choiceId) {
      const choice = choices(state).find((c) => c.id === choiceId);
      if (!choice) return null;
      const s = copy(state);
      const key = `${state.nodeId}/${choice.id}`;
      s.taken[key] = (s.taken[key] || 0) + 1;
      for (const [k, v] of Object.entries(choice.set || {})) {
        if (v === false || v === null || v === '') delete s.vars[k]; else s.vars[k] = v;
      }
      s.via = { nodeId: state.nodeId, choice, continued: isContinue(state) };
      s.error = null;
      return enter(s, choice.next);
    }

    // Steps reached by a list of [stepId, answerId]. Stops at the first answer that is no longer possible
    // (the config changed since): `valid` says how many answers of the list were used.
    function replay(path) {
      const steps = [first()];
      let valid = 0;
      for (const entry of Array.isArray(path) ? path : []) {
        const current = steps[steps.length - 1];
        if (!Array.isArray(entry) || entry[0] !== current.nodeId) break;
        const next = choose(current, entry[1]);
        if (!next) break;
        steps.push(next);
        valid++;
      }
      return { steps, valid };
    }

    const again = (state) => (state.visits[state.nodeId] || 0) > 1;
    function sayOf(state) {
      const n = state.node;
      if (!n) return [];
      const blocks = again(state) && Array.isArray(n.sayAgain) && n.sayAgain.length ? n.sayAgain : n.say;
      return visibleBlocks(blocks, state);
    }
    function askOf(state) {
      const n = state.node;
      if (!n) return '';
      return fill((again(state) && n.askAgain) || n.ask || '', state);
    }
    const replyOf = (state) => (state.via ? visibleBlocks(state.via.choice.reply, state) : []);
    const visibleBlocks = (blocks, state) => (Array.isArray(blocks) ? blocks.filter((b) => b && holds(b.if, state)) : []);

    // {{name}} → value of the variable (empty when unset).
    function fill(text, state) {
      return String(text == null ? '' : text).replace(/\{\{\s*([\w-]+)\s*\}\}/g, (m, k) => (isSet(state.vars[k]) && state.vars[k] !== true ? String(state.vars[k]) : ''));
    }

    function stageOf(state) {
      const id = state.node && state.node.stage;
      const index = stages.findIndex((s) => s && s.id === id);
      return { index, count: stages.length, label: index >= 0 ? stages[index].label : '' };
    }

    return { config, nodes, stages, holds, first, choose, choices, isContinue, replay, sayOf, askOf, replyOf, fill, stageOf, NEXT };
  }

  /*
    Checks a config. Errors make it unusable (a missing step, a duplicate id…); warnings point to likely mistakes
    (a step nobody can reach, a step with no way on). The admin editor and the server run the same rules.
  */
  function check(config) {
    const errors = [];
    const warnings = [];
    if (!config || typeof config !== 'object') return { errors: ['La configuration est vide.'], warnings };
    const nodes = Array.isArray(config.nodes) ? config.nodes : [];
    if (!nodes.length) errors.push('Aucune étape.');
    const ids = new Set();
    for (const n of nodes) {
      if (!n || typeof n.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(n.id)) { errors.push(`Identifiant d'étape invalide : ${JSON.stringify(n && n.id)}.`); continue; }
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

  return { create, check, NEXT };
});
