/*
  The automatic page of a conversation (/conversations/{slug}), shown one step at a time. Made from the page of
  « Taxer, c'est voler ? » (/TaxerVoler/), which keeps its own copy: a fix here may be useful there too.

  The script (steps, answers, which step follows which answer) is data: the page asks the API for the version
  saved in Gestion › Conversations (<meta name="flow-api">). flow-engine.js plays it; this file only draws it.

  Routes: no hash = intro, #etape-N = the Nth step of the visitor's path (the end is a step too), so the
  browser's Back and Forward buttons move through the conversation.
  Progress (the answers chosen) stays in this browser (localStorage); nothing is sent anywhere.
  ?apercu: preview for the admin editor, which sends its unsaved draft with postMessage. Nothing is saved.
*/
(() => {
  'use strict';

  const PREVIEW = new URLSearchParams(location.search).has('apercu');
  const info = (name) => (document.querySelector(`meta[name="${name}"]`) || {}).content || '';
  const STORE_KEY = `mdl.conversation.${info('flow-slug')}${PREVIEW ? '.apercu' : ''}`;
  const API = info('flow-api');
  const KEYS = 'ABCDEFGHI';
  // The language of the page is that of the conversation: an English version has its own page (see Flows::twin).
  const EN = document.documentElement.lang === 'en';
  const t = (fr, en) => (EN ? en : fr);
  const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  let config = null;
  let engine = null;
  let steps = []; // steps[k] = the k-th step of the path (steps[0] = first question)
  let state = { path: [], pos: 0 }; // path = [[stepId, answerId], …], pos = index of the step shown
  let current = null; // view shown: intro, quiz, end

  const $ = (id) => document.getElementById(id);
  const views = { intro: $('view-intro'), quiz: $('view-quiz'), end: $('view-end') };
  const el = {
    bar: $('quiz-bar'), stages: $('stages'), stageCount: $('stage-count'),
    introEyebrow: $('intro-eyebrow'), introTitle: $('intro-title'), introLead: $('intro-lead'), introPills: $('intro-pills'),
    introActions: $('intro-actions'), introHow: $('intro-how'), howTitle: $('how-title'), introAbout: $('intro-about'),
    step: $('step'), eyebrow: $('step-eyebrow'), you: $('step-you'), say: $('step-say'), ask: $('step-ask'), answers: $('answers'),
    prev: $('btn-prev'), next: $('btn-next'), trail: $('trail'), trailList: $('trail-list'),
    endEyebrow: $('end-eyebrow'), endTitle: $('end-title'), endYou: $('end-you'), endSay: $('end-say'),
    endNext: $('end-next'), endNextEyebrow: $('end-next-eyebrow'), endNextTitle: $('end-next-title'), endTrailList: $('end-trail-list'),
    toast: $('toast'),
  };

  /* ---------------- Text: a little Markdown, French typography ---------------- */

  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Straight quotes to French ones, non-breaking spaces before ? ! ; : and inside « ».
  function typography(s) {
    if (EN) return s.replace(/"([^"\n]*)"/g, '“$1”').replace(/(^|[\s(\u201c])'(?=\S)/g, '$1‘').replace(/'/g, '’').replace(/\.\.\./g, '…');
    return s
      .replace(/"([^"\n]*)"/g, '« $1 »')
      .replace(/'/g, '’')
      .replace(/\.\.\./g, '…')
      .replace(/«[ \u00a0]*/g, '«\u00a0').replace(/[ \u00a0]*»/g, '\u00a0»')
      .replace(/^[ \u00a0]+([?!;])/, '\u202f$1')
      .replace(/([^\s\u00a0\u202f(«])[ \u00a0]*([?!;]+)/g, '$1\u202f$2')
      .replace(/([^\s\u00a0\u202f])[ ]*:(?=\s|$)/g, '$1\u00a0:');
  }

  // Keep « devrait-il », « a-t-elle », « laissez-moi »… on one line.
  const keepTogether = (html) => html.replace(/[\p{L}’]+-(?:t-)?(?:ils?|elles?|on|nous|vous|ce|je|tu|moi|toi|y)(?![\p{L}-])/gu, '<span class="nw">$&</span>');

  function inline(s) {
    let h = escapeHtml(typography(s));
    h = h.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\p{L}\p{N}*])\*([^*\n]+)\*(?![\p{L}\p{N}*])/gu, '$1<em>$2</em>')
      .replace(/(^|[^\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu, '$1<em>$2</em>');
    return (EN ? h : keepTogether(h)).replace(/\n/g, '<br>');
  }

  function safeUrl(url, forLink) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^(https?:)?\/\//i.test(u) || (forLink && /^mailto:/i.test(u))) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // javascript:, data:…
    return u; // on this site, e.g. /uploads/2026/12/x.png or /QuizLiberal/
  }

  // [text](url) links; the rest goes through inline(). Link addresses are never retouched.
  const LINK = /\[([^\]\n]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g;
  function md(text) {
    const s = String(text == null ? '' : text);
    let out = '';
    let last = 0;
    for (const m of s.matchAll(LINK)) {
      out += inline(s.slice(last, m.index));
      const href = safeUrl(m[2], true);
      const external = /^(https?:)?\/\//i.test(href) || /^mailto:/i.test(href);
      out += href ? `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${inline(m[1])}</a>` : inline(m[1]);
      last = m.index + m[0].length;
    }
    return out + inline(s.slice(last));
  }
  const paragraphs = (text) => String(text).split(/\n\s*\n/).map((p) => `<p>${md(p.trim())}</p>`).join('');
  const plain = (text) => String(text || '').replace(LINK, '$1').replace(/[*_]/g, '');

  function blocksHtml(blocks, st) {
    const fill = (t) => (engine && st ? engine.fill(t, st) : String(t || ''));
    return (blocks || []).map((b) => {
      if (typeof b.image === 'string') {
        const src = safeUrl(b.image, false);
        return src ? `<figure class="art"><img src="${escapeHtml(src)}" alt="${escapeHtml(b.alt || '')}" loading="lazy" decoding="async"></figure>` : '';
      }
      if (typeof b.quote === 'string') {
        return `<figure class="quote"><blockquote>${paragraphs(fill(b.quote))}</blockquote>${b.by ? `<figcaption>— ${md(fill(b.by))}</figcaption>` : ''}</figure>`;
      }
      return typeof b.text === 'string' ? paragraphs(fill(b.text)) : '';
    }).join('');
  }

  /* ---------------- State (kept in this browser only) ---------------- */

  const storage = (() => {
    try { const s = PREVIEW ? window.sessionStorage : window.localStorage; s.getItem('x'); return s; } catch (e) { return null; }
  })();
  function loadState() {
    try {
      const s = JSON.parse(storage.getItem(STORE_KEY));
      if (s && Array.isArray(s.path) && s.path.every((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string'))) {
        return { path: s.path, pos: Number.isInteger(s.pos) ? s.pos : s.path.length };
      }
    } catch (e) { /* storage unavailable or unreadable: start fresh */ }
    return { path: [], pos: 0 };
  }
  function save() {
    try { storage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode: progress is not kept */ }
  }

  // Replays the stored answers; drops any that the current script no longer allows. Returns how many were dropped.
  function rebuild() {
    const r = engine.replay(state.path);
    steps = r.steps;
    const dropped = state.path.length - r.valid;
    if (dropped > 0) state.path = state.path.slice(0, r.valid);
    state.pos = Math.min(Math.max(state.pos, 0), steps.length - 1);
    return dropped;
  }

  const finished = () => steps.length > 0 && !!(steps[steps.length - 1].node && steps[steps.length - 1].node.end);

  /* ---------------- Views ---------------- */

  function route() {
    if (!engine) return;
    const m = /^#etape-(\d+)$/.exec(location.hash);
    if (!m) return showIntro();
    const want = Number(m[1]) - 1;
    const k = Math.min(Math.max(want, 0), steps.length - 1);
    if (k !== want) history.replaceState(null, '', `${location.pathname}${location.search}#etape-${k + 1}`);
    const direction = current === 'quiz' ? Math.sign(k - state.pos) : 0;
    state.pos = k;
    save();
    showStep(direction);
  }
  function goStep(k) {
    const hash = `#etape-${k + 1}`;
    if (location.hash === hash) route(); else location.hash = hash;
  }
  function goIntro() {
    if (location.hash) history.pushState(null, '', location.pathname + location.search);
    route();
  }
  function show(name) {
    const changed = current !== name;
    current = name;
    for (const [k, v] of Object.entries(views)) v.hidden = k !== name;
    el.bar.hidden = name === 'intro';
    return changed;
  }

  /* ---------------- Intro ---------------- */

  const titleText = () => plain(typography((config.meta && config.meta.title) || 'Conversation'));

  function applyMeta() {
    const meta = config.meta || {};
    // Everything but the title is optional: what is empty is not shown.
    const fill = (node, html) => { node.innerHTML = html; node.hidden = !html; };
    const list = (v) => (Array.isArray(v) ? v.filter((t) => String(t || '').trim()) : []);
    document.querySelectorAll('[data-title]').forEach((n) => { n.textContent = titleText(); });
    fill(el.introEyebrow, md(meta.eyebrow));
    // The row « Partager » (partager.js): the address and the message chosen in Gestion, if any.
    const share = meta.share || {};
    document.querySelectorAll('mdl-partage').forEach((n) => {
      if (share.url) n.setAttribute('adresse', share.url);
      n.setAttribute('titre', plain(typography(share.text || '')) || titleText());
    });
    el.introTitle.innerHTML = md(meta.title || 'Conversation');
    fill(el.introLead, md(meta.lead));
    fill(el.introPills, list(meta.pills).map((p) => `<li class="pill">${md(p)}</li>`).join(''));
    el.howTitle.textContent = typography(meta.howTitle || t('Comment ça marche', 'How it works'));
    fill(el.introHow, list(meta.how).map((t, i) => `<li><span class="step-num">${i + 1}</span><span>${md(t)}</span></li>`).join(''));
    el.introAbout.innerHTML = (Array.isArray(meta.about) ? meta.about : []).map((a) => `
      <details><summary><span>${md(a.title || '')}</span></summary><div class="say">${blocksHtml(a.say)}</div></details>`).join('');
    el.introAbout.hidden = !el.introAbout.innerHTML;
    el.endEyebrow.textContent = typography(meta.endEyebrow || t('Fin de la conversation', 'End of the conversation'));
    const next = meta.next;
    el.endNext.hidden = !(next && next.url && next.title);
    if (!el.endNext.hidden) {
      el.endNext.href = safeUrl(next.url, true) || '#';
      el.endNextEyebrow.textContent = typography(next.eyebrow || t('Et maintenant', 'What next'));
      el.endNextTitle.innerHTML = md(next.title);
    }
  }

  function showIntro() {
    show('intro');
    document.title = `${titleText()} · Mouvement des Libertariens`;
    const startLabel = md((config.meta && config.meta.startLabel) || t('Commencer la conversation', 'Start the conversation'));
    if (!state.path.length) {
      el.introActions.innerHTML = `<button type="button" class="btn btn-accent btn-lg" data-action="start">${startLabel} ${ARROW}</button>`;
    } else if (finished()) {
      el.introActions.innerHTML = `<button type="button" class="btn btn-accent btn-lg" data-action="resume">${t('Revoir la fin', 'See the end again')} ${ARROW}</button>
        <button type="button" class="btn btn-secondary btn-lg" data-action="restart">${t('Recommencer', 'Start again')}</button>`;
    } else {
      const st = steps[state.pos];
      const stage = engine.stageOf(st);
      const count = answeredCount();
      const part = stage.label ? escapeHtml(plain(typography(stage.label))) : '';
      const note = EN
        ? `You have already given ${count} answer${count === 1 ? '' : 's'}${part ? `, and you are in the part “${part}”` : ''}.`
        : `Vous avez déjà donné ${count} réponse${count > 1 ? 's' : ''}${part ? `, vous en êtes à la partie « ${part} »` : ''}.`;
      el.introActions.innerHTML = `<button type="button" class="btn btn-accent btn-lg" data-action="resume">${t('Reprendre la conversation', 'Resume the conversation')} ${ARROW}</button>
        <button type="button" class="btn btn-secondary btn-lg" data-action="restart">${t('Recommencer', 'Start again')}</button>
        <p class="resume-note">${note}</p>`;
    }
  }

  /* ---------------- Steps ---------------- */

  const answeredCount = () => state.path.filter((p, k) => steps[k] && !engine.isContinue(steps[k])).length;

  function drawStages(st) {
    const stage = engine.stageOf(st);
    const end = !!(st.node && st.node.end);
    el.stages.classList.toggle('is-complete', end);
    el.stages.innerHTML = engine.stages.map((s, i) => {
      const cls = i < stage.index ? 'done' : i === stage.index ? 'here' : '';
      return `<li class="${cls}"${i === stage.index ? ' aria-current="step"' : ''} title="${escapeHtml(plain(typography(s.label || '')))}"><span class="bar"></span><span class="sr-only">${escapeHtml(plain(typography(s.label || '')))}</span></li>`;
    }).join('');
    el.stageCount.textContent = stage.index >= 0 ? `${stage.index + 1}/${stage.count}` : '';
    el.stageCount.setAttribute('aria-label', stage.index >= 0 ? `${t('Partie', 'Part')} ${stage.index + 1} ${t('sur', 'of')} ${stage.count}` : '');
  }

  function youHtml(st) {
    if (!st.via || st.via.continued) return '';
    return `<span class="you-label">${t('Vous', 'You')}</span>${md(engine.fill(st.via.choice.label, st))}`;
  }

  function showStep(direction) {
    const st = steps[state.pos];
    if (st.node && st.node.end) return showEnd();
    const entering = show('quiz');
    drawStages(st);
    const stage = engine.stageOf(st);
    el.eyebrow.textContent = stage.index >= 0 ? `${t('Partie', 'Part')} ${stage.index + 1} ${t('sur', 'of')} ${stage.count} · ${plain(typography(stage.label))}` : '';

    const you = youHtml(st);
    el.you.hidden = !you;
    el.you.innerHTML = you;
    el.say.innerHTML = blocksHtml(engine.replyOf(st), st) + blocksHtml(engine.sayOf(st), st);
    const ask = engine.askOf(st);
    el.ask.hidden = !ask;
    el.ask.innerHTML = ask ? md(ask) : '';
    document.title = `${plain(typography(ask || stage.label || 'Conversation'))} · ${titleText()}`;

    const options = st.error ? [] : engine.choices(st);
    const chosen = state.path[state.pos] && state.path[state.pos][0] === st.nodeId ? state.path[state.pos][1] : null;
    if (st.error || !options.length) {
      el.answers.innerHTML = `<p class="problem">${escapeHtml(st.error || t('Cette étape n’a pas de suite.', 'This step leads nowhere.'))} <button type="button" class="btn btn-secondary" data-action="restart">${t('Recommencer', 'Start again')}</button></p>`;
    } else if (engine.isContinue(st)) {
      const c = options[0];
      el.answers.innerHTML = `<div class="continue-row"><button type="button" class="btn btn-primary btn-lg" data-choice="${escapeHtml(c.id)}">${md(engine.fill(c.label, st))} ${ARROW}</button></div>`;
    } else {
      el.answers.innerHTML = options.map((c, i) => `
        <button type="button" class="answer" data-choice="${escapeHtml(c.id)}" aria-pressed="${c.id === chosen}">
          ${i < KEYS.length ? `<span class="answer-key" aria-hidden="true">${KEYS[i]}</span>` : ''}
          <span class="answer-label">${md(engine.fill(c.label, st))}</span>
        </button>`).join('');
    }
    if (ask) el.answers.setAttribute('aria-labelledby', 'step-ask'); else el.answers.removeAttribute('aria-labelledby');

    el.prev.disabled = state.pos === 0;
    const canRedo = state.pos < state.path.length;
    el.next.disabled = !canRedo;
    el.next.className = `btn ${canRedo ? 'btn-primary' : 'btn-secondary'}`;
    el.next.title = canRedo ? t('Reprendre la réponse déjà choisie', 'Go on with the answer already chosen') : t('Choisissez une réponse pour continuer', 'Choose an answer to continue');

    drawTrail(el.trailList);
    el.trail.hidden = !el.trailList.children.length;

    if (direction) {
      el.step.classList.remove('slide-next', 'slide-prev');
      void el.step.offsetWidth; // restart the animation
      el.step.classList.add(direction > 0 ? 'slide-next' : 'slide-prev');
    }
    if (direction || entering) {
      window.scrollTo(0, 0);
      el.step.focus({ preventScroll: true });
    }
  }

  // The answers given so far; each one is a way back to its question.
  function drawTrail(list) {
    const items = [];
    for (let k = 0; k < state.path.length; k++) {
      const st = steps[k];
      const after = steps[k + 1];
      if (!st || !after || engine.isContinue(st)) continue;
      const q = engine.askOf(st) || (st.node && st.node.label) || '';
      const where = k < state.pos ? 'past' : k === state.pos ? 'current' : 'ahead';
      const spoken = plain(typography(q)).trim();
      items.push(`<li class="is-${where}"><button type="button" data-step="${k}"${where === 'current' ? ' aria-current="step"' : ''}
          aria-label="Question ${items.length + 1}${where === 'ahead' ? t(' (plus loin dans votre parcours)', ' (further along your path)') : ''}${t(' :', ':')} ${escapeHtml(spoken)}${/[.?!…]$/.test(spoken) ? '' : '.'} ${t('Votre réponse :', 'Your answer:')} ${escapeHtml(plain(typography(engine.fill(after.via.choice.label, after))))}">
        <span class="trail-num" aria-hidden="true">${items.length + 1}</span>
        <span class="trail-q" aria-hidden="true">${md(q)}</span>
        <span class="trail-a" aria-hidden="true">${md(engine.fill(after.via.choice.label, after))}</span>
      </button></li>`);
    }
    list.innerHTML = items.join('');
  }

  /* ---------------- End ---------------- */

  function showEnd() {
    const entering = show('end');
    const st = steps[state.pos];
    drawStages(st);
    document.title = `${plain(typography(st.node.title || t('Fin', 'The end')))} · ${titleText()}`;
    el.endTitle.innerHTML = md(st.node.title || t('Merci d’avoir participé.', 'Thank you for taking part.'));
    const you = youHtml(st);
    el.endYou.hidden = !you;
    el.endYou.innerHTML = you;
    el.endSay.innerHTML = blocksHtml(engine.replyOf(st), st) + blocksHtml(engine.sayOf(st), st);
    drawTrail(el.endTrailList);
    if (entering) {
      window.scrollTo(0, 0);
      el.endTitle.focus({ preventScroll: true });
    }
  }

  /* ---------------- Actions ---------------- */

  let advanceTimer = 0;
  function choose(id) {
    clearTimeout(advanceTimer);
    const k = state.pos;
    const st = steps[k];
    if (!st || !engine.choices(st).some((c) => c.id === id)) return;
    const same = state.path[k] && state.path[k][0] === st.nodeId && state.path[k][1] === id;
    if (!same) {
      // A different answer: what came after it no longer applies.
      state.path = state.path.slice(0, k).concat([[st.nodeId, id]]);
      rebuild();
    }
    save();
    el.answers.querySelectorAll('[data-choice]').forEach((b) => { if (b.classList.contains('answer')) b.setAttribute('aria-pressed', String(b.dataset.choice === id)); });
    // Short pause so the choice is seen.
    advanceTimer = setTimeout(() => goStep(k + 1), engine.isContinue(st) ? 0 : 220);
  }

  function restart() {
    if (state.path.length && !finished() && !window.confirm(t('Effacer votre parcours et recommencer depuis la première question ?', 'Erase your path and start again from the first question?'))) return;
    clearTimeout(advanceTimer);
    state = { path: [], pos: 0 };
    rebuild();
    save();
    goStep(0);
  }

  let toastTimer = 0;
  function toast(message) {
    clearTimeout(toastTimer);
    el.toast.textContent = message;
    el.toast.hidden = false;
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 3200);
  }

  // Fr / En: the other version has the same steps and answers, so the visitor goes on from the same place.
  function switchLanguage(link) {
    const kept = state.path.length > 0, slug = link.dataset.langSwitch;
    // « Taxer = voler ? » has a page of its own, with its own key.
    if (kept) try { storage.setItem(slug === 'taxer-voler' ? 'taxervoler.v1' : `mdl.conversation.${slug}`, JSON.stringify(state)); } catch (e) { /* private mode */ }
    link.hash = kept && current !== 'intro' ? location.hash : '';
  }

  document.addEventListener('click', (e) => {
    if (!engine) return;
    const lang = e.target.closest('[data-lang-switch]');
    if (lang) return switchLanguage(lang);
    const choice = e.target.closest('[data-choice]');
    if (choice) return choose(choice.dataset.choice);
    const step = e.target.closest('[data-step]');
    if (step) return goStep(Number(step.dataset.step));
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    switch (btn.dataset.action) {
      case 'start': state = { path: [], pos: 0 }; rebuild(); save(); goStep(0); break;
      case 'resume': goStep(state.pos); break;
      case 'restart': restart(); break;
      case 'prev': if (state.pos > 0) goStep(state.pos - 1); break;
      case 'next': if (state.pos < state.path.length) goStep(state.pos + 1); break;
      case 'home': e.preventDefault(); goIntro(); break;
      default: break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!engine || (current !== 'quiz' && current !== 'end') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowLeft' && state.pos > 0) { e.preventDefault(); goStep(state.pos - 1); return; }
    if (current !== 'quiz') return;
    if (e.key === 'ArrowRight' && state.pos < state.path.length) { e.preventDefault(); goStep(state.pos + 1); return; }
    const key = e.key.toUpperCase();
    const k = KEYS.indexOf(key) >= 0 ? KEYS.indexOf(key) : '123456789'.indexOf(key);
    if (key.length !== 1 || k < 0) return;
    const buttons = el.answers.querySelectorAll('[data-choice]');
    if (buttons[k]) { e.preventDefault(); choose(buttons[k].dataset.choice); }
  });

  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);

  /* ---------------- Loading the script ---------------- */

  const usable = (c) => !!c && window.FlowEngine && FlowEngine.check(c).errors.length === 0;

  function begin(cfg) {
    config = cfg;
    engine = FlowEngine.create(cfg);
    applyMeta();
    const fresh = !steps.length;
    if (fresh) state = loadState();
    const dropped = rebuild();
    if (dropped > 0 && !PREVIEW) toast(t('La conversation a été mise à jour depuis votre dernière visite : vous reprenez un peu plus tôt.', 'The conversation has been updated since your last visit: you resume a little earlier.'));
    save();
    if (!fresh && current === 'quiz') showStep(0); else route();
  }

  async function fetchJson(url, ms) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : 0;
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      return r.ok ? await r.json() : null;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function load() {
    const r = await fetchJson(API, 10000);
    const cfg = r && r.flow && r.flow.config;
    if (!usable(cfg)) {
      el.introActions.innerHTML = `<p class="notice">${t('La conversation n’a pas pu être chargée. Vérifiez votre connexion puis rechargez la page.', 'The conversation could not be loaded. Check your connection, then reload the page.')}</p>`;
      return;
    }
    begin(cfg);
  }

  // Admin preview: the editor (same site) sends its draft; every change it sends is shown at once.
  function listenToEditor() {
    $('preview-banner').hidden = false;
    if ($('draft-banner')) $('draft-banner').hidden = true;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent) return;
      if (e.origin !== location.origin && !(local && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(e.origin))) return;
      const d = e.data;
      if (!d || d.type !== 'flow-preview' || !d.config) return;
      const { errors } = FlowEngine.check(d.config);
      if (errors.length) { toast(`Aperçu impossible : ${errors[0]}`); return; }
      if (d.restart) { state = { path: [], pos: 0 }; steps = []; try { storage.removeItem(STORE_KEY); } catch (err) { /* ignore */ } }
      begin(d.config);
      if (d.restart) goStep(0);
    });
    if (window.parent !== window) window.parent.postMessage({ type: 'flow-preview-ready' }, '*');
    else load(); // opened on its own: show the published version, without saving anything
  }

  if (PREVIEW) listenToEditor(); else load();
})();
