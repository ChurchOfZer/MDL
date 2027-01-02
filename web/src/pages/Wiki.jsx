import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router';
import { api, assetUrl } from '../lib/api.js';
import { noBreak } from '../lib/typo.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { searchKey } from '../lib/format.js';
import { busiestSide, initialOf, placeHandles } from '../lib/wiki.js';
import { Button, Empty, LoadError, PageHeader, Skeleton, Spinner } from '../components/ui.jsx';
import { Markdown } from '../components/Markdown.jsx';
import { Icon } from '../components/Icon.jsx';
import { PageSpinner } from '../components/Layout.jsx';
import NotFound from './NotFound.jsx';

/** Until the wiki is published (Gestion > Wiki), only administrators can read it. */
export default function Wiki() {
  const { user, settings, loading } = useSession();
  if (loading) return <PageSpinner />;
  if (!settings.wiki_open && !user?.is_admin) return <NotFound title="Wiki en préparation">Le wiki n'est pas encore publié. Revenez bientôt !</NotFound>;
  return <WikiPages />;
}

/**
 * The wiki: a table of contents of keywords. A keyword opens its page in a box over the table;
 * the dots around the box lead to related pages (hover for a preview, click the preview to go there).
 */
function WikiPages() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, settings } = useSession();
  const toc = useLoad(() => api('/wiki').then((d) => d.pages), []);
  const [query, setQuery] = useState('');
  // With a page open, the page box sets the title (its effect runs before this one, so this one must stay out).
  useEffect(() => { if (!slug) document.title = 'Wiki · Mouvement des Libertariens'; }, [slug]);

  const groups = useMemo(() => {
    const q = searchKey(query);
    const shown = (toc.data || []).filter((p) => !q || searchKey(`${p.keyword} ${p.title}`).includes(q));
    const byLetter = new Map();
    shown.forEach((p) => {
      const letter = initialOf(p.keyword);
      if (!byLetter.has(letter)) byLetter.set(letter, []);
      byLetter.get(letter).push(p);
    });
    return [...byLetter.entries()];
  }, [toc.data, query]);

  return (
    <div className="page max-w-5xl pb-8">
      <PageHeader eyebrow="Ressources" title="Wiki"
        actions={user?.is_admin && <Button to="/gestion/wiki" variant="secondary" icon="edit">Gérer le wiki</Button>}>
        Les notions clés, reliées entre elles. Choisissez un mot-clé pour ouvrir sa page, puis passez sur les points autour de la page pour découvrir les pages liées.
      </PageHeader>
      {!settings.wiki_open && (
        <p className="mb-8 flex items-center gap-2.5 rounded-xl border border-dashed border-line-strong bg-sunken px-4 py-3 text-sm font-medium">
          <Icon name="lock" size={18} className="shrink-0 text-muted" />Le wiki n'est pas publié : vous le voyez parce que vous êtes administrateur.
        </p>
      )}

      {toc.data?.length > 0 && (
        <label className="relative mb-8 block max-w-sm">
          <span className="sr-only">Rechercher un mot-clé</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="wiki-search" className="input pl-10" placeholder="Rechercher un mot-clé" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {toc.error && <LoadError error={toc.error} onRetry={toc.reload} />}
      {toc.loading && !toc.data && <div className="space-y-3"><Skeleton className="h-6 w-16" /><Skeleton className="h-24" /></div>}
      {toc.data?.length === 0 && <Empty icon="nodes" title="Le wiki est vide pour l'instant" />}
      {toc.data?.length > 0 && groups.length === 0 && <Empty icon="search" title="Aucun mot-clé trouvé">Essayez une autre orthographe.</Empty>}

      <div className="space-y-8">
        {groups.map(([letter, pages]) => (
          <section key={letter} aria-labelledby={`wiki-letter-${letter}`} className="grid gap-3 sm:grid-cols-[3rem_1fr]">
            <h2 id={`wiki-letter-${letter}`} className="font-display text-2xl font-bold text-muted sm:pt-0.5">{letter}</h2>
            <ul className="flex flex-wrap gap-2">
              {pages.map((p) => (
                <li key={p.id}>
                  <Link to={`/wiki/${p.slug}`} title={p.keyword !== p.title ? p.title : undefined}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-1.5 font-semibold transition-colors hover:border-primary hover:text-link ${p.published ? 'border-line bg-surface' : 'border-dashed border-line-strong bg-sunken'} ${p.slug === slug ? 'border-primary text-link' : ''}`}>
                    {p.keyword}
                    {!p.published && <span className="pill pill-yellow !h-5">brouillon</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {slug && <PageBox slug={slug} onClose={() => navigate('/wiki')} />}
    </div>
  );
}

/** The page over the table of contents, with its handles on the edges. */
function PageBox({ slug, onClose }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const { data: page, error, loading, reload } = useLoad(() => api(`/wiki/${encodeURIComponent(slug)}`).then((d) => d.page), [slug]);
  useTitle(page?.title || 'Wiki');
  const [active, setActive] = useState(null); // index of the handle whose preview is shown
  const activeRef = useRef(null);
  activeRef.current = active;
  const hideTimer = useRef(null);
  const pointer = useRef(null);
  const frame = useRef(null);
  const scroller = useRef(null);
  const handleRefs = useRef([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const handles = page && page.slug === slug ? page.handles : [];
  const spots = useMemo(() => placeHandles(handles), [handles]);

  // While the box is open: no page scroll behind it; Escape closes the preview, then the box.
  useEffect(() => {
    const previous = document.activeElement;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (activeRef.current === null) closeRef.current();
      else setActive(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      clearTimeout(hideTimer.current);
      previous?.focus?.();
    };
  }, []);

  // A new page starts at its top, with no preview open.
  useEffect(() => {
    setActive(null);
    if (scroller.current) scroller.current.scrollTop = 0;
    frame.current?.focus({ preventScroll: true });
  }, [page?.id]);

  const show = (i) => { clearTimeout(hideTimer.current); setActive(i); };
  const hideSoon = () => { clearTimeout(hideTimer.current); hideTimer.current = setTimeout(() => setActive(null), 200); };
  const go = (i) => { setActive(null); navigate(`/wiki/${handles[i].page.slug}`); };

  // Mouse: hovering shows the preview, a click opens the page. Keyboard: focus shows it, Enter opens.
  // Touch has no hover: the first tap shows the preview, a second tap (on the dot or the preview) opens.
  const onHandleClick = (i) => {
    const type = pointer.current;
    pointer.current = null;
    if ((type === 'touch' || type === 'pen') && active !== i) show(i);
    else go(i);
  };

  const notFound = error?.status === 404;
  const minHeight = `${Math.max(18, busiestSide(handles) * 3 + 3)}rem`;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5 py-7 sm:p-10">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div ref={frame} tabIndex={-1} role="dialog" aria-modal="true" aria-label={page?.title || 'Page du wiki'}
        className="relative flex max-h-full w-full max-w-3xl flex-col outline-none" style={{ minHeight: `min(${minHeight}, 100%)` }}>
        <div ref={scroller} onPointerDown={() => setActive(null)}
          className="min-h-0 flex-1 overflow-y-auto rounded-2xl border-2 border-ink/80 bg-surface shadow-2xl">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface/95 px-5 pb-2 pt-4 backdrop-blur sm:px-8">
            <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
              <Icon name="arrow-left" size={16} />Sommaire
            </button>
            <div className="flex items-center gap-2">
              {loading && page && <Spinner size={16} className="text-muted" />}
              {user?.is_admin && page && <Button to={`/gestion/wiki/${page.id}`} variant="ghost" size="sm" icon="edit">Modifier</Button>}
              <Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="Fermer la page" />
            </div>
          </div>
          <div className="px-5 pb-8 pt-2 sm:px-8 sm:pb-10">
            {notFound && <Empty icon="search" title="Page introuvable">Cette page n'existe pas ou n'est plus publiée.</Empty>}
            {error && !notFound && <LoadError error={error} onRetry={reload} />}
            {!page && loading && <div className="space-y-4"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-40" /></div>}
            {page && !notFound && <PageContent key={page.id} page={page} />}
          </div>
        </div>

        {handles.map((h, i) => (
          <button key={h.page.id} ref={(el) => { handleRefs.current[i] = el; }} type="button"
            aria-label={`Page liée : ${h.page.keyword}`} aria-expanded={active === i}
            style={{ left: `${spots[i].left}%`, top: `${spots[i].top}%` }}
            onPointerDown={(e) => { pointer.current = e.pointerType; }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(i); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') hideSoon(); }}
            onFocus={() => { if (!pointer.current) show(i); }}
            onBlur={hideSoon}
            onClick={() => onHandleClick(i)}
            className={`absolute z-20 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md ring-[3px] ring-surface transition-[transform,background-color] duration-150 hover:scale-125 focus-visible:scale-125 focus-visible:outline-none ${active === i ? 'scale-125 bg-primary' : h.page.published ? 'bg-ink' : 'bg-muted'}`} />
        ))}
      </div>

      {active !== null && handles[active] && (
        <Preview handle={handles[active]} anchor={handleRefs.current[active]}
          onEnter={() => show(active)} onLeave={hideSoon} onOpen={() => go(active)} />
      )}
    </div>,
    document.body
  );
}

function PageContent({ page }) {
  return (
    <article className="rise">
      {!page.published && <span className="pill pill-yellow mb-3">Brouillon</span>}
      <h1 className="text-3xl font-bold leading-tight sm:text-5xl">{noBreak(page.title)}</h1>
      {page.body.trim() && <Markdown source={page.body} className="mt-6" />}
      {page.images.length > 0 && (
        <div className={`mt-8 grid gap-3 ${page.images.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {page.images.map((img, i) => (
            <figure key={`${img.url}-${i}`} className="min-w-0">
              <a href={assetUrl(img.url)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-sunken">
                <img src={assetUrl(img.url)} alt={img.caption || ''} loading="lazy" referrerPolicy="no-referrer"
                  className={`w-full object-cover transition-transform duration-300 hover:scale-[1.02] ${page.images.length > 1 ? 'aspect-[4/3]' : 'max-h-[28rem]'}`} />
              </a>
              {img.caption && <figcaption className="mt-1.5 text-sm text-muted">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </article>
  );
}

const PREVIEW_WIDTH = 272;
const GAP = 14;

/** The small card next to a handle: image, title and opening lines of the linked page. Clicking it opens that page. */
function Preview({ handle, anchor, onEnter, onLeave, onOpen }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const { page, side } = handle;

  // Placed outside the box on the handle's side, then kept inside the window.
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const a = anchor.getBoundingClientRect();
    const w = Math.min(PREVIEW_WIDTH, window.innerWidth - 16);
    const h = ref.current.offsetHeight;
    const cx = a.left + a.width / 2;
    const cy = a.top + a.height / 2;
    let left = { left: a.left - GAP - w, right: a.right + GAP, top: cx - w / 2, bottom: cx - w / 2 }[side];
    let top = { top: a.top - GAP - h, bottom: a.bottom + GAP, left: cy - h / 2, right: cy - h / 2 }[side];
    // No room outside on that side (a phone, a wide box): put it inside instead.
    if (side === 'left' && left < 8) left = a.right + GAP;
    if (side === 'right' && left + w > window.innerWidth - 8) left = a.left - GAP - w;
    if (side === 'top' && top < 8) top = a.bottom + GAP;
    if (side === 'bottom' && top + h > window.innerHeight - 8) top = a.top - GAP - h;
    left = Math.min(Math.max(8, left), window.innerWidth - 8 - w);
    top = Math.min(Math.max(8, top), window.innerHeight - 8 - h);
    setPos({ left, top, width: w });
  }, [anchor, side, page.id]);

  return (
    <button ref={ref} type="button" onClick={onOpen} onPointerEnter={onEnter} onPointerLeave={onLeave} onFocus={onEnter} onBlur={onLeave}
      style={pos ? { left: pos.left, top: pos.top, width: pos.width } : { left: -9999, top: 0, width: PREVIEW_WIDTH }}
      className="rise fixed z-[60] overflow-hidden rounded-xl border border-line bg-surface text-left shadow-2xl transition-shadow hover:shadow-[0_20px_50px_-12px_rgb(0_0_0/0.5)] focus-visible:ring-2 focus-visible:ring-primary">
      {page.image && <img src={assetUrl(page.image)} alt="" referrerPolicy="no-referrer" className="h-28 w-full object-cover" />}
      <span className="block p-3.5">
        <span className="flex items-center gap-2">
          <span className="font-display text-base font-bold leading-snug">{noBreak(page.title)}</span>
          {!page.published && <span className="pill pill-yellow !h-5">brouillon</span>}
        </span>
        {page.excerpt && <span className="mt-1 line-clamp-3 block text-sm text-muted">{noBreak(page.excerpt)}</span>}
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link">Ouvrir cette page <Icon name="arrow-right" size={15} /></span>
      </span>
    </button>
  );
}
