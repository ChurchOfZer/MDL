// The top bar of libertarien.net, for the pages that are not part of its React app: the conversations, Naufrages, TaxerVoler
// and QuizLiberal. This is the only copy: they all load it from /barre, and browsers check for a new version every 5 minutes.
// The links come from menu.json, also used by Header in src/components/Layout.jsx; sizes and colours are the same as there.
// It holds the only language switch of the site. A page with another version says so in its <head>:
//   <link rel="alternate" hreflang="en" href="…">
// If it also has its own link to that version (a[data-lang], a[data-lang-switch] or .lg a), hidden by the bar, the switch goes
// through it, so that the page can hand over where the visitor is.
// Load it at the start of <body>, without defer, so that the page does not jump:
//   <script src="/barre" data-polices="polices/"></script>
//   data-polices  folder of the three fonts, seen from the page, for a page that does not already load them
// An element with data-barre-remplace is replaced by the bar; without JavaScript it stays.
(() => {
  // Not in a frame (pdf.js, preview in Gestion), nor in a page opened from the disk.
  if (window !== window.parent || location.protocol === 'file:') return;
  const me = document.currentScript, root = document.documentElement;
  const live = /(^|\.)libertarien\.net$/.test(location.hostname), home = live ? '' : 'https://www.libertarien.net';
  const LINKS = /* menu.json */[];
  // The language of the page. A page that only exists in French keeps the menu in the language the visitor chose last (same key
  // as in src/lib/lang.jsx).
  const page = /^en/.test(root.lang) ? 'en' : 'fr', other = page === 'en' ? 'fr' : 'en';
  let twin = document.querySelector(`link[rel=alternate][hreflang=${other}]`)?.href;
  if (twin && live) twin = new URL(twin).pathname;
  const remember = (l) => { try { localStorage.setItem('mdl-langue', l); } catch { /* storage unavailable */ } };
  let lang = page;
  if (!twin && page === 'fr') try { if (localStorage.getItem('mdl-langue') === 'en') lang = 'en'; } catch { /* storage unavailable */ }
  const en = lang === 'en', t = (fr, english) => (en ? english : fr), top = en ? '/en' : '/';

  // Links not for everyone: the wiki once it is published (Gestion > Wiki), and those of the members. Whether the wiki is
  // published is remembered, so that the bar does not move.
  let wiki = false;
  try { wiki = localStorage.getItem('mdl-wiki') === '1'; } catch { /* storage unavailable */ }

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
a.lt,nav.lt a[href*="//libertarien.net"],.lg,nav.lang,.lang-row{display:none}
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
.row{max-width:82rem;display:flex;height:64px;align-items:center;gap:12px}
a{color:inherit;text-decoration:none}svg{flex:none;display:block}
.logo{display:flex;flex:none;align-items:center;gap:10px;font:700 15px/1.25 "Bricolage Grotesque Variable","IBM Plex Sans","Segoe UI",system-ui,sans-serif;white-space:nowrap}.logo span{display:none}
.full{display:none;margin-left:8px;align-items:center}
.item{border-radius:8px;padding:8px 12px;font-size:15px;line-height:24px;color:var(--muted);white-space:nowrap;transition:color .15s,background-color .15s}.item:hover{color:var(--ink)}.item[aria-current]{background:var(--sunken);color:var(--ink)}
.end{margin-left:auto;display:flex;align-items:center;gap:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 16px;border:0;border-radius:10px;background:none;color:var(--ink);font:600 15px/1 "IBM Plex Sans","Segoe UI",system-ui,sans-serif;white-space:nowrap;cursor:pointer}.btn:hover{background:var(--sunken)}
.go{background:var(--primary);color:#fff}.go:hover{background:var(--hover)}.in{display:none}.menu{width:40px;padding:0}
.lang{display:flex;flex:none;border:1px solid var(--line);border-radius:8px;padding:1px}.lang>*{display:flex;align-items:center;height:32px;padding:0 8px;border:0;border-radius:6px;background:none;font:600 14px/1 "IBM Plex Sans","Segoe UI",system-ui,sans-serif;color:var(--muted);cursor:pointer}.lang>:hover{color:var(--ink)}.lang>[aria-current]{background:var(--sunken);color:var(--ink);cursor:default}
.me{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border:1px solid var(--line);border-radius:50%;background:var(--surface)}.me:hover{background:var(--sunken)}.me b{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:#14191d;color:#fff;font-size:12px;font-weight:700}
.list{border-bottom:1px solid var(--line);background:var(--surface);max-height:calc(100vh - 65px);overflow:auto}.list .page{display:flex;flex-direction:column;gap:4px;padding-top:12px;padding-bottom:12px}
:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
@media(min-width:400px){.logo span{display:block}}
@media(min-width:640px){.page{padding-left:max(24px,env(safe-area-inset-left));padding-right:max(24px,env(safe-area-inset-right))}.in{display:inline-flex}.logo br{display:none}}
@media(min-width:82rem){.logo br{display:inline}.full{display:flex}.full .item{padding:8px 4px}.lang>*{padding:0 6px}.in{padding:0 8px}.menu,.list{display:none}}
@media(prefers-reduced-motion:reduce){.item{transition:none}}`;

  // TaxerVoler is one of the conversations.
  const here = (href) => (href !== '/' && location.pathname.replace(/^\/TaxerVoler\//i, '/conversations/').startsWith(href) ? ' aria-current="page"' : '');
  const item = ({ href, label, only, en: english }) => `<a class="item" href="${home}${(en && english?.href) || href}"${here(href)}${only ? ` data-only="${only}"${only === 'wiki' && wiki ? '' : ' hidden'}` : ''}>${(en && english?.label) || label}</a>`;
  // Going to the other version is done in switchTo, below; this address is for a new tab.
  const LANGS = [['fr', 'Fr', 'Français'], ['en', 'En', 'English']].map(([l, label, name]) => (l === lang ? `<span lang="${l}" aria-current="true" title="${name}">${label}</span>`
    : twin ? `<a lang="${l}" hreflang="${l}" href="${twin}" title="${name}" aria-label="${name}">${label}</a>` : `<button type="button" lang="${l}" title="${name}" aria-label="${name}">${label}</button>`)).join('');
  const bar = document.createElement('mdl-barre'), $ = (s) => shadow.querySelector(s), shadow = bar.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${STYLE}</style><header class="top"><div class="page row">
<a class="logo" href="${home}${top}" aria-label="${t('Mouvement des Libertariens, accueil', 'Mouvement des Libertariens, home page')}">${LOGO}<span>Mouvement<br> des Libertariens</span></a>
<nav class="full" aria-label="${t('Navigation principale', 'Main navigation')}">${LINKS.map(item).join('')}</nav>
<div class="end"><div class="lang" role="group" aria-label="Langue / Language">${LANGS}</div><a class="btn in" href="${home}/connexion">${t('Connexion', 'Log in')}</a><a class="btn go" href="${home}/adherer">${t('Adhérer', 'Join')}</a>
<button class="btn menu" type="button" aria-expanded="false" aria-controls="list" aria-label="Menu"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></div></div></header>
<nav class="list" id="list" aria-label="${t('Navigation mobile', 'Mobile navigation')}" hidden><div class="page">${LINKS.map(item).join('')}${item({ href: '/connexion', label: t('Connexion', 'Log in') })}</div></nav>`;

  const button = $('.menu'), list = $('.list');
  const toggle = (open) => {
    list.hidden = !open;
    button.setAttribute('aria-expanded', open);
    $('.menu path').setAttribute('d', open ? 'M18 6 6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16');
  };
  button.onclick = () => toggle(list.hidden);
  bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { toggle(false); button.focus(); } });

  if (twin) remember(lang);
  $('.lang a, .lang button').onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const next = en ? 'fr' : 'en', own = next === other && document.querySelector('a[data-lang-switch],a[data-lang],.lg a');
    remember(next);
    if (own) { e.preventDefault(); own.click(); } else if (!twin) location.reload();
  };

  const old = document.querySelector('[data-barre-remplace]');
  if (old) old.replaceWith(bar); else me.after(bar);
  document.addEventListener('DOMContentLoaded', () => bar.toggleAttribute('data-bar', !!document.querySelector('.bar #yr')));

  // A member who is logged in sees the questionnaires and their account, as on the site.
  if (live) fetch('/api/session', { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).then((s) => {
    if (!s) return;
    const open = !!s.settings?.wiki_open;
    const show = (only, yes) => shadow.querySelectorAll(`[data-only=${only}]`).forEach((a) => { a.hidden = !yes; });
    show('wiki', open);
    show('members', !!s.user);
    try { if (open) localStorage.setItem('mdl-wiki', '1'); else localStorage.removeItem('mdl-wiki'); } catch { /* storage unavailable */ }
    const user = s.user;
    if (!user) return;
    shadow.querySelector('.list [href$="/connexion"]')?.remove();
    const a = document.createElement('a'), b = document.createElement('b');
    a.className = 'me';
    a.href = '/espace';
    a.title = t('Mon espace', 'My space');
    a.setAttribute('aria-label', `${a.title} (${user.first_name})`);
    b.textContent = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase();
    a.append(b);
    $('.go').replaceWith(a);
    $('.in').remove();
  }).catch(() => {});
})();
