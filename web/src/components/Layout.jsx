import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useSession, rolesOf } from '../lib/session.jsx';
import { CERTS, CERT_TONE, initials } from '../lib/format.js';
import { useMenuLang } from '../lib/lang.jsx';
import { Icon } from './Icon.jsx';
import { Mark } from './Mark.jsx';
import { Button, Spinner } from './ui.jsx';
import MENU from '../../menu.json';

/** The links of menu.json, in the language of the menu, this visitor can use: the wiki once it is published (administrators open it from Gestion), and those of the members. */
const linksFor = (user, settings, english) => MENU.filter((l) => !l.only || (l.only === 'wiki' ? settings.wiki_open : user)).map((l) => (english ? { ...l, ...l.en } : l));

export function Layout() {
  const { t } = useMenuLang();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:shadow">{t('Aller au contenu', 'Skip to content')}</a>
      <Header />
      <main id="main" className="flex-1">
        <Suspense fallback={<PageSpinner />}><Outlet /></Suspense>
      </main>
      <Footer />
    </div>
  );
}

export function PageSpinner() {
  return <div className="flex justify-center py-24 text-muted"><Spinner size={28} /></div>;
}

function navClass({ isActive }) {
  // Slightly tighter in the full bar, so that every link fits on one line.
  return `rounded-lg px-3 py-2 nav:px-1 text-[0.9375rem] font-medium transition-colors ${isActive ? 'bg-sunken text-ink' : 'text-muted hover:text-ink'}`;
}

function NavItem({ link }) {
  // Separate apps in their own folders on the server, not pages of this site: plain links, not router links.
  if (link.site) return <a href={link.href} className={navClass({ isActive: false })}>{link.label}</a>;
  return <NavLink to={link.href} end={link.href === '/' || link.href === '/en'} className={navClass}>{link.label}</NavLink>;
}

/**
 * « Fr En », the only switch of the site: the page in the other language, with its menu. On a page that only exists in French,
 * it changes the menu. The other pages have the same one in web/barre.js.
 */
function LangSwitch() {
  const { lang, versions, choose, fixed } = useMenuLang();
  const { search, hash } = useLocation();
  if (fixed) return null;
  const item = 'flex h-8 items-center rounded-md px-2 nav:px-1.5 text-sm font-semibold transition-colors';
  return (
    <div className="flex shrink-0 rounded-lg border border-line p-px" role="group" aria-label="Langue / Language">
      {[['fr', 'Fr', 'Français'], ['en', 'En', 'English']].map(([value, label, name]) => {
        if (value === lang) return <span key={value} lang={value} aria-current="true" title={name} className={`${item} bg-sunken text-ink`}>{label}</span>;
        const props = { lang: value, title: name, 'aria-label': name, className: `${item} text-muted hover:text-ink`, onClick: () => choose(value) };
        return versions
          ? <Link key={value} to={{ pathname: versions[value], search, hash }} hrefLang={value} {...props}>{label}</Link>
          : <button key={value} type="button" {...props}>{label}</button>;
      })}
    </div>
  );
}

function Header() {
  const { en, t, to } = useMenuLang();
  const { user, settings } = useSession();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  const links = linksFor(user, settings, en);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
      <div className="page flex h-16 max-w-[85rem] items-center gap-3">
        <Link to={to('/')} className="flex shrink-0 items-center gap-2.5" aria-label={t('Mouvement des Libertariens, accueil', 'Mouvement des Libertariens, home page')}>
          <Mark size={36} levels={{ DN: 'SA', EA: 'SA' }} label="Mouvement des Libertariens" />
          <span className="hidden font-display text-[15px] font-bold leading-tight whitespace-nowrap min-[400px]:block">Mouvement<br className="sm:hidden nav:inline" /> des Libertariens</span>
        </Link>
        <nav className="ml-2 hidden items-center nav:flex" aria-label={t('Navigation principale', 'Main navigation')}>
          {links.map((l) => <NavItem key={l.href} link={l} />)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LangSwitch />
          {user ? (
            <AccountMenu />
          ) : (
            <>
              <Link to="/connexion" className="btn btn-ghost hidden sm:inline-flex nav:!px-2">{t('Connexion', 'Log in')}</Link>
              <Button to="/adherer" variant="primary">{t('Adhérer', 'Join')}</Button>
            </>
          )}
          <button className="btn btn-ghost btn-icon nav:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label="Menu">
            <Icon name={open ? 'x' : 'menu'} size={20} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="rise border-t border-line bg-surface nav:hidden" aria-label={t('Navigation mobile', 'Mobile navigation')}>
          <div className="page flex flex-col gap-1 py-3">
            {links.map((l) => <NavItem key={l.href} link={l} />)}
            {!user && <NavLink to="/connexion" className={navClass}>{t('Connexion', 'Log in')}</NavLink>}
          </div>
        </nav>
      )}
    </header>
  );
}

function AccountMenu() {
  const { t, to } = useMenuLang();
  const { user, logout } = useSession();
  const roles = rolesOf(user);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const item = 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sunken';
  return (
    <div className="relative" ref={ref}>
      <button className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1 pr-2.5 hover:bg-sunken" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={`${t('Mon compte', 'My account')} (${user.first_name})`}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{initials(user)}</span>
        <span className="hidden max-w-[9rem] truncate text-sm font-semibold sm:block nav:hidden">{user.first_name}</span>
        <Icon name="chevron-down" size={16} className="text-muted" />
      </button>
      {open && (
        <div role="menu" className="rise absolute right-0 top-12 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-xl">
          <div className="px-3 pb-2.5 pt-2">
            <p className="truncate font-semibold">{user.first_name} {user.last_name}</p>
            <p className="truncate text-sm text-muted">@{user.username}</p>
            <span className={`pill mt-2 ${CERT_TONE[user.certification]}`}>{CERTS[user.certification]}</span>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link role="menuitem" to="/espace" className={item}><Icon name="target" />{t('Mon espace', 'My space')}</Link>
          <Link role="menuitem" to="/questionnaire" className={item}><Icon name="book" />{t('Questionnaires', 'Questionnaires')}</Link>
          <Link role="menuitem" to="/profil" className={item}><Icon name="user" />{t('Mon profil', 'My profile')}</Link>
          {roles.canCoopt && <Link role="menuitem" to="/adherer" className={item}><Icon name="send" />{t('Coopter un candidat', 'Co-opt a candidate')}</Link>}
          {(roles.isStaff) && <Link role="menuitem" to="/gestion" className={item}><Icon name="sliders" />{t('Gestion', 'Administration')}</Link>}
          <div className="my-1 h-px bg-line" />
          <button role="menuitem" className={`${item} w-full text-left`} onClick={async () => { navigate(to('/')); await logout(); }}>
            <Icon name="logout" />{t('Se déconnecter', 'Log out')}
          </button>
        </div>
      )}
    </div>
  );
}

const THEMES = [
  { value: 'system', label: ['Système', 'System'], icon: 'monitor' },
  { value: 'light', label: ['Clair', 'Light'], icon: 'sun' },
  { value: 'dark', label: ['Sombre', 'Dark'], icon: 'moon' },
];

function ThemeSwitch() {
  const { t: text } = useMenuLang();
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('mdl-theme') || 'system'; } catch { return 'system'; }
  });
  const choose = (value) => {
    setTheme(value);
    if (value === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = value;
    try { localStorage.setItem('mdl-theme', value); } catch { /* storage unavailable */ }
  };
  return (
    <div className="inline-flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label={text('Thème', 'Theme')}>
      {THEMES.map((t) => (
        <button key={t.value} role="radio" aria-checked={theme === t.value} onClick={() => choose(t.value)} title={text(...t.label)}
          className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${theme === t.value ? 'bg-sunken text-ink' : 'text-muted hover:text-ink'}`}>
          <Icon name={t.icon} size={15} /><span className="hidden sm:inline">{text(...t.label)}</span>
        </button>
      ))}
    </div>
  );
}

function Footer() {
  const { t, to } = useMenuLang();
  const { settings } = useSession();
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="page flex flex-col gap-8 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-sm items-start gap-3">
          <Mark size={40} certification="PP" label="Mouvement des Libertariens" />
          <div>
            <p className="font-display font-bold">Mouvement des Libertariens</p>
            <p className="mt-1 text-sm text-muted">{t('Liberté, Paix et Prospérité. Le phare des libertariens francophones.', 'Liberty, Peace and Prosperity. The beacon of French-speaking libertarians.')}</p>
          </div>
        </div>
        <nav className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm" aria-label={t('Pied de page', 'Footer')}>
          <Link to={to('/commencer')} className="text-muted hover:text-ink">{t('Par où commencer\u00A0?', 'Where to start')}</Link>
          <Link to={to('/conversations')} className="text-muted hover:text-ink">Conversations</Link>
          <Link to={to('/civilisation')} className="text-muted hover:text-ink">{t('Civilisation', 'Civilization')}</Link>
          <Link to={to('/blog')} className="text-muted hover:text-ink">Blog</Link>
          <Link to="/membres" className="text-muted hover:text-ink">{t('Membres', 'Members')}</Link>
          {settings.wiki_open && <Link to="/wiki" className="text-muted hover:text-ink">Wiki</Link>}
          <Link to={to('/librairie')} className="text-muted hover:text-ink">{t('Bibliothèque', 'Library')}</Link>
          <Link to={to('/memes')} className="text-muted hover:text-ink">{t('Mèmes Libres', 'Free Memes')}</Link>
          <Link to={to('/liens')} className="text-muted hover:text-ink">{t('Liens', 'Links')}</Link>
          <Link to={to('/boutique')} className="text-muted hover:text-ink">{t('Boutique', 'Shop')}</Link>
          <Link to="/adherer" className="text-muted hover:text-ink">{t('Adhérer', 'Join')}</Link>
          <Link to="/contact" className="text-muted hover:text-ink">Contact</Link>
        </nav>
        <ThemeSwitch />
      </div>
      <div className="page pb-[max(2rem,env(safe-area-inset-bottom))] text-xs text-muted">© {new Date().getFullYear()} Mouvement des Libertariens</div>
    </footer>
  );
}
