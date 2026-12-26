/*
  « Continuer avec votre IA », at the end of a conversation: <mdl-votre-ia slug="…" titre="…"></mdl-votre-ia>.
  Used by the automatic pages (/conversations/{slug}) and by /TaxerVoler/, in the language of the page.

  Same idea as the form of the page « Conversations » (web/src/components/AskAI.jsx and web/src/lib/ask.js: keep the list
  of apps the same in both), but on the subject of this conversation. The question is optional: without one, the AI app
  suggests how to go on. Nothing is sent to this site.
*/
(() => {
  'use strict';

  // Apps that open with the text already written when it is given in their address.
  const APPS = [
    ['ChatGPT', 'https://chatgpt.com/?q='],
    ['Claude', 'https://claude.ai/new?q='],
    ['Perplexity', 'https://www.perplexity.ai/search?q='],
    ['Grok', 'https://grok.com/?q='],
    ['Le Chat', 'https://chat.mistral.ai/chat?q='],
  ];
  const EN = document.documentElement.lang === 'en';
  const t = (fr, en) => (EN ? en : fr);
  // The site's folder, from the address of this file: …/conversations/_page/votre-ia.js
  const SITE = new URL('../../', document.currentScript.src).href;
  const EXAMPLES = EN
    ? ['What is the strongest objection?', 'Are there examples in history?', 'What should I read next?']
    : ['Quelle est l’objection la plus forte\u202f?', 'Y a-t-il des exemples dans l’histoire\u202f?', 'Que lire pour aller plus loin\u202f?'];
  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function promptFor(question, slug, title) {
    const page = `${SITE}arguments/${slug}`;
    const all = `${SITE}arguments`;
    return (EN ? [
      `I have just finished “${title}”, a conversation on the site of the Mouvement des Libertariens. Go on with me on this subject, as a libertarian in the tradition of Murray Rothbard and Hans-Hermann Hoppe would (natural law, Austrian school).`,
      '',
      'Before you answer, open these pages and build on their arguments:',
      `- The full text of this conversation: ${page}`,
      `- All our arguments, on other subjects (in French): ${all}`,
      '',
      'Give the addresses of the pages you used, and point out what you add yourself.',
      '',
      question ? `My question: ${question}` : 'To begin, suggest three questions that would take this subject further, then wait for my choice.',
    ] : [
      `Je viens de terminer « ${title} », une conversation du site du Mouvement des Libertariens. Continue avec moi sur ce thème, comme le ferait un libertarien de la tradition de Murray Rothbard et de Hans-Hermann Hoppe (droit naturel, école autrichienne).`,
      '',
      'Avant de répondre, ouvre ces pages et appuie-toi sur leurs arguments :',
      `- Le texte intégral de cette conversation : ${page}`,
      `- Tous nos arguments, sur d’autres sujets : ${all}`,
      '',
      'Donne les adresses des pages utilisées, et signale ce que tu ajoutes toi-même.',
      '',
      question ? `Ma question : ${question}` : 'Pour commencer, propose-moi trois questions qui prolongent ce thème, puis attends mon choix.',
    ]).join('\n');
  }

  customElements.define('mdl-votre-ia', class extends HTMLElement {
    connectedCallback() {
      if (this.firstElementChild) return;
      const title = (this.getAttribute('titre') || '').replace(/\u00ad/g, '').replace(/'/g, '’').trim();
      const shown = escapeHtml(title).replace(/ ([?!;:])/g, '\u00a0$1');
      this.innerHTML = `
        <section class="card ia" aria-labelledby="ia-title">
          <h2 id="ia-title" class="ia-title">${t('Continuer avec votre IA', 'Keep talking with your AI')}</h2>
          <p class="ia-lead">${t(`Une autre question\u202f? Votre IA prolonge le thème «\u00a0${shown}\u00a0» en libertarien, à partir de nos arguments.`,
    `Another question? Your AI will take “${shown}” further, as a libertarian, building on our arguments.`)}</p>
          <label class="sr-only" for="ia-question">${t('Votre question (facultative)', 'Your question (optional)')}</label>
          <textarea id="ia-question" rows="2" maxlength="500" placeholder="${t('Votre question, ou rien\u00a0: l’IA vous proposera des pistes', 'Your question, or nothing: the AI will suggest some')}"></textarea>
          <p class="ia-examples"><span>${t('Par exemple\u00a0:', 'For example:')}</span>${EXAMPLES.map((e) => `<button type="button">${e}</button>`).join('')}</p>
          <div class="ia-apps">
            ${APPS.map(([name], i) => `<a class="btn ${i ? 'btn-secondary' : 'btn-primary'}" target="_blank" rel="noopener noreferrer">${name}<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>`).join('')}
            <button type="button" class="btn btn-ghost" data-ia-copy>${t('Copier le texte', 'Copy the text')}</button>
          </div>
          <p class="ia-status" role="status"></p>
          <details><summary>${t('Voir le texte envoyé', 'See the text that is sent')}</summary><pre></pre></details>
          <p class="ia-note">${t('Ce texte part chez l’IA que vous choisissez, pas chez nous. Une IA peut se tromper\u00a0: vérifiez dans', 'This text goes to the AI you choose, not to us. An AI can be wrong: check')}
            <a href="${escapeHtml(`${SITE}arguments/${this.getAttribute('slug')}`)}">${t('le texte de la conversation', 'the text of the conversation')}</a>.</p>
        </section>`;
      const $ = (s) => this.querySelector(s);
      const input = $('textarea');
      const status = $('.ia-status');
      const links = [...this.querySelectorAll('.ia-apps a')];
      let prompt = '';
      const update = () => {
        prompt = promptFor(input.value.trim(), this.getAttribute('slug'), title);
        links.forEach((a, i) => { a.href = APPS[i][1] + encodeURIComponent(prompt); });
        $('pre').textContent = prompt;
        $('.ia-examples').hidden = !!input.value.trim();
        status.textContent = '';
      };
      // The text is copied too, for the apps (or the days) where it does not show up.
      const copy = async () => { try { await navigator.clipboard.writeText(prompt); return true; } catch (e) { return false; } };
      input.addEventListener('input', update);
      this.addEventListener('click', async (e) => {
        const example = e.target.closest('.ia-examples button');
        if (example) { input.value = example.textContent; update(); input.focus(); return; }
        const i = links.indexOf(e.target.closest('a'));
        if (i >= 0) {
          const opens = t(`${APPS[i][0]} s’ouvre dans un nouvel onglet.`, `${APPS[i][0]} opens in a new tab.`);
          status.textContent = await copy() ? `${opens} ${t('Si le texte n’y apparaît pas, collez-le\u00a0: il est copié.', 'If the text does not show up there, paste it: it is copied.')}` : opens;
        } else if (e.target.closest('[data-ia-copy]')) {
          status.textContent = await copy() ? t('Texte copié. Collez-le dans l’IA de votre choix.', 'Text copied. Paste it into the AI of your choice.')
            : t('Copie impossible\u00a0: ouvrez «\u00a0Voir le texte envoyé\u00a0» et copiez-le.', 'The copy failed: open “See the text that is sent” and copy it.');
        }
      });
      update();
    }
  });
})();
