// The top bar of libertarien.net, for the pages that are not part of its React app: Naufrages and TaxerVoler.
// Same links, sizes and colours as Header in V2/web/src/components/Layout.jsx: a change there is made here too.
// The same file is in both projects. Load it at the start of <body>, without defer, so that the page does not jump:
//   <script src="barre.js" data-polices="polices/"></script>
//   data-polices  folder of the three fonts, seen from the page, for a page that does not already load them
// An element with data-barre-remplace is replaced by the bar; without JavaScript it stays.
(() => {
  // Not in a frame (pdf.js, preview in Gestion), nor in a page opened from the disk.
  if (window !== window.parent || location.protocol === 'file:') return;
  const me = document.currentScript, root = document.documentElement;
  const live = /(^|\.)libertarien\.net$/.test(location.hostname), home = live ? '' : 'https://www.libertarien.net';
  const NB = '\u00a0';
  const LINKS = [['/', 'Accueil'], ['/QuizLiberal/', 'Quiz'], ['/conversations', 'Conversations'], ['/Naufrages/', 'Naufrages'], ['/librairie', 'Librairie'], ['/blog', 'Blog'],
    ['/memes', `Mèmes${NB}Libres`], ['/liens', 'Liens'], ['/boutique', 'Boutique'], ['/membres', 'Membres']];

  // The wiki comes before the memes once it is published (Gestion > Wiki). The last answer is remembered, so that the bar does not move.
  const WIKI = ['/wiki', 'Wiki'];
  try { if (localStorage.getItem('mdl-wiki') === '1') LINKS.splice(LINKS.findIndex(([href]) => href === '/memes'), 0, WIKI); } catch { /* storage unavailable */ }

  // The light or dark choice made at the bottom of libertarien.net.
  try { const t = localStorage.getItem('mdl-theme'); if (t === 'light' || t === 'dark') root.dataset.theme = t; } catch { /* storage unavailable */ }

  const fonts = me.dataset.polices && new URL(me.dataset.polices, location.href).href;
  if (fonts && document.fonts) {
    for (const [name, file, weight] of [['IBM Plex Sans', 'ibm-plex-sans-latin-500-normal', '500'], ['IBM Plex Sans', 'ibm-plex-sans-latin-600-normal', '600'], ['Bricolage Grotesque Variable', 'bricolage-grotesque-latin-wght-normal', '200 800']]) {
      document.fonts.add(new FontFace(name, `url(${fonts}${file}.woff2)`, { weight, display: 'swap' }));
    }
  }

  // Around the bar. On a narrow screen the bar of the country pages (year, unit) sticks alone, to leave room for the charts.
  const css = document.createElement('style');
  css.textContent = `:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}html{scroll-padding-top:8rem}
mdl-barre{display:block;position:sticky;top:0;z-index:40}
a.lt,nav.lt a[href*="//libertarien.net"]{display:none}
@media(min-width:75rem){.bar{top:65px}}@media(max-width:74.99rem){mdl-barre[data-bar]{position:relative}}
@media print{mdl-barre{display:none}}`;
  if (!me.dataset.polices) css.textContent = css.textContent.replace('html{scroll-padding-top:8rem}', '');
  document.head.append(css);

  const HALF = [['f', 'M-379 -66A385 385 0 0 1 374 -92L293 -92A307 307 0 0 0 -300 -66Z'], ['f', 'M-208 -66A218 218 0 0 1 199 -88L109 -88A140 140 0 0 0 -124 -66Z'], ['b', 'M-536 -66A540 540 0 0 1 432 -324L329 -324A462 462 0 0 0 -457 -66Z']];
  const LOGO = `<svg viewBox="-700 -800 1600 1600" width="36" height="36" aria-hidden="true"><defs>
<linearGradient id="b"><stop stop-color="#0162af"/><stop offset=".45" stop-color="#0089d1"/></linearGradient>
<linearGradient id="f"><stop stop-color="#ee4127"/><stop offset=".5" stop-color="#f6911e"/><stop offset="1" stop-color="#ffde00"/></linearGradient>
<linearGradient id="a" x2="0" y2="1"><stop stop-color="#f7a51c"/><stop offset=".5" stop-color="#ffe000"/><stop offset="1" stop-color="#f58220"/></linearGradient></defs>
<circle cx="100" r="800" fill="#14191d"/>${HALF.map(([c, d]) => `<path fill="url(#${c})" d="${d}"/><path fill="url(#${c})" d="${d}" transform="scale(1,-1)"/>`).join('')}
<polygon fill="url(#a)" points="-643,0 482,-35 362,-262 392,-262 842,0 392,262 362,262 482,35"/></svg>`;

  const STYLE = `:host{--surface:light-dark(#fff,#161d23);--sunken:light-dark(#eaeef3,#1c252c);--line:light-dark(#dde3ea,#2a353e);--ink:light-dark(#14191d,#e8eef3);--muted:light-dark(#56626e,#98a6b2);--primary:light-dark(#0162af,#1f74c4);--hover:light-dark(#014f8c,#2a84d8);
font:500 16px/1.55 "IBM Plex Sans","Segoe UI",system-ui,-apple-system,sans-serif;color:var(--ink);text-align:left}
*{box-sizing:border-box}[hidden]{display:none!important}
.top{border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--surface) 88%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.page{width:100%;max-width:1200px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
.row{display:flex;height:64px;align-items:center;gap:12px}
a{color:inherit;text-decoration:none}svg{flex:none;display:block}
.logo{display:flex;align-items:center;gap:10px;font:700 15px/1.25 "Bricolage Grotesque Variable","IBM Plex Sans","Segoe UI",system-ui,sans-serif;white-space:nowrap}.logo span{display:none}
.full{display:none;margin-left:8px;align-items:center}
.item{border-radius:8px;padding:8px 12px;font-size:15px;line-height:24px;color:var(--muted);white-space:nowrap;transition:color .15s,background-color .15s}.item:hover{color:var(--ink)}.item[aria-current]{background:var(--sunken);color:var(--ink)}
.end{margin-left:auto;display:flex;align-items:center;gap:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 16px;border:0;border-radius:10px;background:none;color:var(--ink);font:600 15px/1 "IBM Plex Sans","Segoe UI",system-ui,sans-serif;white-space:nowrap;cursor:pointer}.btn:hover{background:var(--sunken)}
.go{background:var(--primary);color:#fff}.go:hover{background:var(--hover)}.in{display:none}.menu{width:40px;padding:0}
.me{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border:1px solid var(--line);border-radius:50%;background:var(--surface)}.me:hover{background:var(--sunken)}.me b{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#14191d;color:#fff;font-size:12px;font-weight:700}
.list{border-bottom:1px solid var(--line);background:var(--surface);max-height:calc(100vh - 65px);overflow:auto}.list .page{display:flex;flex-direction:column;gap:4px;padding-top:12px;padding-bottom:12px}
:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
@media(min-width:400px){.logo span{display:block}}
@media(min-width:640px){.page{padding-left:max(24px,env(safe-area-inset-left));padding-right:max(24px,env(safe-area-inset-right))}.in{display:inline-flex}.logo br{display:none}}
@media(min-width:75rem){.logo br{display:inline}.full{display:flex}.full .item{padding:8px 5px}.menu,.list{display:none}}
@media(prefers-reduced-motion:reduce){.item{transition:none}}`;

  // TaxerVoler is one of the conversations.
  const here = (href) => (href !== '/' && location.pathname.replace(/^\/TaxerVoler\//i, '/conversations/').startsWith(href) ? ' aria-current="page"' : '');
  const item = ([href, label]) => `<a class="item" href="${home}${href}"${here(href)}>${label}</a>`;
  const bar = document.createElement('mdl-barre'), $ = (s) => shadow.querySelector(s), shadow = bar.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${STYLE}</style><header class="top"><div class="page row">
<a class="logo" href="${home}/" aria-label="Mouvement des Libertariens, accueil">${LOGO}<span>Mouvement<br> des Libertariens</span></a>
<nav class="full" aria-label="Navigation principale">${LINKS.map(item).join('')}</nav>
<div class="end"><a class="btn in" href="${home}/connexion">Connexion</a><a class="btn go" href="${home}/adherer">Adhérer</a>
<button class="btn menu" type="button" aria-expanded="false" aria-controls="list" aria-label="Menu"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></div></div></header>
<nav class="list" id="list" aria-label="Navigation mobile" hidden><div class="page">${LINKS.map(item).join('')}${item(['/connexion', 'Connexion'])}</div></nav>`;

  const button = $('.menu'), list = $('.list');
  const toggle = (open) => {
    list.hidden = !open;
    button.setAttribute('aria-expanded', open);
    $('.menu path').setAttribute('d', open ? 'M18 6 6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16');
  };
  button.onclick = () => toggle(list.hidden);
  bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { toggle(false); button.focus(); } });

  const old = document.querySelector('[data-barre-remplace]');
  if (old) old.replaceWith(bar); else me.after(bar);
  document.addEventListener('DOMContentLoaded', () => bar.toggleAttribute('data-bar', !!document.querySelector('.bar #yr')));

  // A member who is logged in sees the questionnaires and their account, as on the site.
  if (live) fetch('/api/session', { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).then((s) => {
    if (!s) return;
    const open = !!s.settings?.wiki_open;
    for (const nav of shadow.querySelectorAll('.full,.list .page')) {
      const link = nav.querySelector('[href$="/wiki"]');
      if (!open) link?.remove();
      else if (!link) nav.querySelector('[href$="/memes"]').insertAdjacentHTML('beforebegin', item(WIKI));
    }
    try { if (open) localStorage.setItem('mdl-wiki', '1'); else localStorage.removeItem('mdl-wiki'); } catch { /* storage unavailable */ }
    const user = s.user;
    if (!user) return;
    for (const nav of shadow.querySelectorAll('.full,.list .page')) {
      nav.querySelector('[href$="/connexion"]')?.remove();
      nav.insertAdjacentHTML('beforeend', item(['/questionnaire', 'Questionnaire']));
    }
    const a = document.createElement('a'), b = document.createElement('b');
    a.className = 'me';
    a.href = '/espace';
    a.title = 'Mon espace';
    a.setAttribute('aria-label', `Mon espace (${user.first_name})`);
    b.textContent = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase();
    a.append(b);
    $('.go').replaceWith(a);
    $('.in').remove();
  }).catch(() => {});
})();
