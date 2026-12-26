// The row « Partager » of every page of libertarien.net: <mdl-partage></mdl-partage>.
// Plain links to the social networks: nothing is loaded from them, and they learn nothing until a visitor clicks.
// Used by the React app (components/Share.jsx), the conversations, TaxerVoler, QuizLiberal and Naufrages, which all load
// /partager.js?v=N: raise N in each of them after a change, SiteGround caches this file.
//   adresse  the address to share (otherwise the canonical address of the page, or its own)
//   titre    the text that goes with it (otherwise og:title, or the title of the page)
//   centre   centres the row
// The colours and the font are those of the text around it. In English on a page with lang="en".
// Icons: Simple Icons (CC0).
(() => {
  if (!window.customElements || customElements.get('mdl-partage')) return;
  const NETWORKS = [
    ['X', (u, t) => `https://x.com/intent/post?text=${t}&url=${u}`, 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z'],
    ['Facebook', (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`, 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z'],
    ['LinkedIn', (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'],
    ['WhatsApp', (u, t) => `https://wa.me/?text=${t}%20${u}`, 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'],
    ['Telegram', (u, t) => `https://t.me/share/url?url=${u}&text=${t}`, 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'],
  ];
  const STYLE = `:host{display:flex;flex-wrap:wrap;align-items:center;gap:2px;color:inherit;font-size:14px;line-height:1.4}:host([hidden]){display:none}:host([centre]){justify-content:center}
span{font-weight:600;margin-right:6px}
a,button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:40px;height:40px;padding:0;border:0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:none;transition:background-color .15s}
a:hover,button:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
svg{display:block;width:18px;height:18px;fill:currentColor}.l{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;width:20px;height:20px}
b{font-weight:600;padding:0 8px 0 2px}b:empty{display:none}
@media(max-width:420px){a,button{min-width:36px}}
@media print{:host{display:none}}`;
  const meta = (s, a) => document.querySelector(s)?.getAttribute(a) || '';

  customElements.define('mdl-partage', class extends HTMLElement {
    static observedAttributes = ['adresse', 'titre'];
    connectedCallback() {
      if (!this.shadowRoot) {
        const en = document.documentElement.lang === 'en', on = (n) => (en ? `Share on ${n}` : `Partager sur ${n}`), copy = en ? 'Copy the link' : 'Copier le lien';
        this.done = en ? 'Link copied' : 'Lien copié';
        this.attachShadow({ mode: 'open' }).innerHTML = `<style>${STYLE}</style><span>${en ? 'Share' : 'Partager'}</span>${NETWORKS.map(([n, , d]) => `<a target="_blank" rel="noopener noreferrer" title="${on(n)}" aria-label="${on(n)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></a>`).join('')}<button type="button" title="${copy}" aria-label="${copy}"><svg class="l" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></button><b role="status"></b>`;
        this.shadowRoot.querySelector('button').onclick = () => this.copy();
      }
      this.update();
    }
    attributeChangedCallback() { if (this.shadowRoot) this.update(); }
    get address() { return this.getAttribute('adresse') || meta('link[rel=canonical]', 'href') || location.origin + location.pathname; }
    get text() { return (this.getAttribute('titre') || meta('meta[property="og:title"]', 'content') || document.title).replace(/\u00ad/g, '').trim(); }
    update() {
      const u = encodeURIComponent(this.address), t = encodeURIComponent(this.text);
      this.shadowRoot.querySelectorAll('a').forEach((a, i) => { a.href = NETWORKS[i][1](u, t); });
    }
    async copy() {
      const said = this.shadowRoot.querySelector('b');
      try { await navigator.clipboard.writeText(this.address); said.textContent = this.done; } catch { said.textContent = this.address; }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { said.textContent = ''; }, 4000);
    }
  });
})();
