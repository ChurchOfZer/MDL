import { createContext, useContext, useMemo, useState } from 'react';
import { useLocation } from 'react-router';

/*
 * The language is in the address: /en/blog is the English version of /blog. Texts are written where they are used, in both
 * languages: t('Lire', 'Read'). A page that only exists in French stays in French; the menu around it keeps the language the
 * visitor chose, remembered under the same key as in the top bar of the other pages (web/barre.js). Gestion and the
 * questionnaires are always in French, menu included, without the switch.
 */
const KEY = 'mdl-langue';
// The pages with an English version. The names must match the rules in public/.htaccess.
const PAIRED = /^\/(blog(\/[^/]+)?|civilisation|commencer|conversations|librairie|memes|liens|boutique)?\/?$/;

const FRENCH_ONLY = /^\/(gestion|questionnaire|espace)(\/|$)/;

const LangContext = createContext(null);

function remembered() {
  try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr'; } catch { return 'fr'; }
}

/** The address of a page of the app in a language: "/blog" → "/en/blog". Unchanged if it has no English version. */
export function pathIn(lang, to) {
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(to);
  return lang === 'en' && PAIRED.test(path) ? `/en${path === '/' ? '' : path}${rest}` : to;
}

export function LangProvider({ children }) {
  const { pathname } = useLocation();
  const [chosen, setChosen] = useState(remembered);
  const english = /^\/en(\/|$)/.test(pathname);
  const french = english ? pathname.slice(3) || '/' : pathname; // the same page in French
  const paired = PAIRED.test(french);
  const lang = english ? 'en' : 'fr';
  const fixed = FRENCH_ONLY.test(pathname);
  const menuLang = english || paired || fixed ? lang : chosen;
  // During the render, not after: the row « Partager » reads it as soon as it is in the page.
  document.documentElement.lang = lang;

  const value = useMemo(() => ({
    lang,
    menuLang,
    fixed,
    /** The addresses of this page in each language, or null when it only exists in French. */
    versions: paired ? { fr: french, en: pathIn('en', french) } : null,
    choose: (next) => {
      try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
      setChosen(next);
    },
  }), [lang, menuLang, french, paired, fixed]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

const texts = (lang) => ({ lang, en: lang === 'en', t: (fr, en) => (lang === 'en' ? en : fr), to: (path) => pathIn(lang, path) });

/** For a page: { lang, en, t, to }. t(fr, en) picks a text, to(path) the address of a page in this language. */
export function useLang() {
  const { lang } = useContext(LangContext);
  return useMemo(() => texts(lang), [lang]);
}

/** The same for the menu and the foot of the page, with { versions, choose, fixed } for the switch. */
export function useMenuLang() {
  const { menuLang, versions, choose, fixed } = useContext(LangContext);
  return useMemo(() => ({ ...texts(menuLang), versions, choose, fixed }), [menuLang, versions, choose, fixed]);
}
