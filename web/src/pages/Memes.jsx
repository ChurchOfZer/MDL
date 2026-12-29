import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { BASE, api, assetUrl } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { plural } from '../lib/format.js';
import { useLang } from '../lib/lang.jsx';
import { masonry, searchMemes } from '../lib/memes.js';
import { Button, Empty, LoadError, Notice, PageHeader, Skeleton, Tabs, useToast } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';
import { Linkify } from '../components/Linkify.jsx';

/** Public gallery. The album and the open image are in the address (?album=3&image=12), so both can be shared. */
export default function Memes() {
  const { en, t } = useLang();
  useTitle(t('Mèmes Libres', 'Free Memes'));
  const { user } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { data, error, loading, reload } = useLoad(() => api('/memes'), []);
  const [query, setQuery] = useState('');

  const albums = useMemo(() => (data?.albums || []).filter((a) => a.count > 0), [data]);
  const album = albums.find((a) => String(a.id) === params.get('album'));
  const albumId = album?.id;
  const memes = data?.memes;
  const shown = useMemo(() => searchMemes((memes || []).filter((m) => !albumId || m.album_id === albumId), query), [memes, albumId, query]);

  const go = (changes, options) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, String(v)); else next.delete(k); }
    const search = next.toString();
    navigate({ pathname: location.pathname, search: search && `?${search}` }, options);
  };

  const imageId = params.get('image');
  // A shared address may point outside the current album or search: browse the whole gallery then.
  const inShown = shown.some((m) => String(m.id) === imageId);
  const list = inShown ? shown : memes || [];
  const index = imageId ? list.findIndex((m) => String(m.id) === imageId) : -1;
  // Opened from the grid: Back closes the image, so closing it goes back too.
  const close = () => { if (location.state?.fromGrid) navigate(-1); else go({ image: null }, { replace: true }); };

  return (
    <div className="page">
      <PageHeader eyebrow={t('Galerie', 'Gallery')} title={t('Mèmes Libres', 'Free Memes')} actions={(user?.is_admin || memes?.length > 0) && (
        <>
          {memes?.length > 0 && (
            <a className="btn btn-primary" href={`${BASE}api/memes/download${albumId ? `?album=${albumId}` : ''}`} download
              title={`${plural(album ? album.count : memes.length, 'image', 'images')} ${t('dans une archive .zip', 'in a .zip archive')}`}>
              <Icon name="download" size={18} />{albumId ? t('Télécharger l\'album', 'Download the album') : t('Tout télécharger', 'Download all')}
            </a>
          )}
          {user?.is_admin && <Button to="/gestion/memes" variant="secondary" icon="upload">Gérer les mèmes</Button>}
        </>
      )}>
        {t('Des images à partager sans modération pour faire circuler les idées de liberté.', 'Images to share without moderation, to spread the ideas of liberty. Most of their texts are in French.')}
      </PageHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>}
      {memes?.length === 0 && <Empty icon="image" title={t('Aucun mème pour l\'instant', 'No meme yet')} action={user?.is_admin && <Button to="/gestion/memes" icon="upload">Ajouter des images</Button>} />}
      {memes?.length > 0 && (
        <>
          {imageId && index < 0 && <Notice tone="warning" className="mb-5">{t('Cette image n\'est plus dans la galerie.', 'This image is no longer in the gallery.')}</Notice>}
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            {albums.length > 0 && (
              <Tabs className="flex-wrap" value={albumId || 0} onChange={(v) => go({ album: v, image: null }, { replace: true })}
                tabs={[{ value: 0, label: t('Tous', 'All'), count: memes.length }, ...albums.map((a) => ({ value: a.id, label: (en && a.name_en) || a.name, count: a.count }))]} />
            )}
            <label className="relative block w-full max-w-sm lg:w-64 lg:shrink-0">
              <span className="sr-only">{t('Rechercher un mème', 'Search for a meme')}</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="memes-search" type="search" className="input pl-10" placeholder={t('Rechercher', 'Search')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          {shown.length === 0
            ? <Empty icon="search" title={t('Aucun mème trouvé', 'No meme found')} />
            : <Grid memes={shown} onOpen={(m) => go({ image: m.id }, { state: { fromGrid: true } })} />}
        </>
      )}
      {index >= 0 && (
        <Lightbox list={list} index={index} onClose={close}
          onMove={(i) => go({ image: list[i].id }, { replace: true, state: location.state })} />
      )}
    </div>
  );
}

function Grid({ memes, onOpen }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setWidth(ref.current.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const columns = width < 560 ? 2 : width < 900 ? 3 : 4;
  const { tiles, height } = useMemo(() => masonry(memes, { width, columns, gap: width < 560 ? 10 : 16 }), [memes, width, columns]);
  return (
    <ul ref={ref} className="relative" style={{ height }}>
      {width > 0 && memes.map((m, i) => (
        <li key={m.id} className="absolute" style={tiles[i]}>
          <button type="button" onClick={() => onOpen(m)} title={m.title}
            className="group relative block h-full w-full overflow-hidden rounded-xl border border-line bg-sunken transition-shadow hover:shadow-lg">
            <img src={assetUrl(m.thumb)} alt={m.title} loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]" />
            {/\.gif$/.test(m.url) && <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-bold text-white">GIF</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Lightbox({ list, index, onClose, onMove }) {
  const toast = useToast();
  const { t, to } = useLang();
  const box = useRef(null);
  const touch = useRef(null);
  const meme = list[index];
  const move = (delta) => { const i = index + delta; if (i >= 0 && i < list.length) onMove(i); };

  const latest = useRef({});
  latest.current = { onClose, move };
  useEffect(() => {
    const previous = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') latest.current.onClose();
      else if (e.key === 'ArrowLeft') latest.current.move(-1);
      else if (e.key === 'ArrowRight') latest.current.move(1);
      else if (e.key === 'Tab') {
        // Keep the focus inside the window.
        const items = [...box.current.querySelectorAll('a[href], button:not(:disabled), [tabindex="0"]')];
        const at = items.indexOf(document.activeElement);
        if (e.shiftKey ? at <= 0 : at === items.length - 1) { e.preventDefault(); items[e.shiftKey ? items.length - 1 : 0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    box.current.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  // Neighbours are loaded ahead, so that the arrows answer at once.
  useEffect(() => {
    for (const m of [list[index + 1], list[index - 1]]) if (m) new Image().src = assetUrl(m.url);
  }, [list, index]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${BASE}${to('/memes').slice(1)}?image=${meme.id}`);
      toast(t('Lien copié', 'Link copied'));
    } catch {
      toast(t('Impossible de copier le lien', 'The link could not be copied'), 'error');
    }
  };
  const ratio = meme.width / meme.height;
  const extension = meme.url.split('.').pop();
  const arrow = 'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80';

  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label={meme.title} tabIndex={-1} className="fixed inset-0 z-50 flex flex-col bg-[#0b0f12] text-white outline-none">
      <div className="flex items-center gap-2 px-3 pb-2 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-5">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base">{meme.title}</p>
        <span className="shrink-0 text-sm tabular-nums text-white/70" aria-live="polite">{index + 1} / {list.length}</span>
        <Button variant="on-dark" size="sm" icon="link" onClick={copyLink} aria-label={t('Copier le lien', 'Copy the link')} title={t('Copier le lien', 'Copy the link')} />
        <a href={assetUrl(meme.url)} download={`${meme.title.replace(/[\\/:*?"<>|]+/g, ' ').trim()}.${extension}`} className="btn btn-on-dark btn-sm btn-icon" aria-label={t('Télécharger l\'image', 'Download the image')} title={t('Télécharger', 'Download')}><Icon name="download" size={16} /></a>
        <Button variant="on-dark" size="sm" icon="x" onClick={onClose} aria-label={t('Fermer', 'Close')} title={t('Fermer', 'Close')} />
      </div>
      <div className={`relative flex min-h-0 flex-1 items-center justify-center px-2 [container-type:size] sm:px-20 ${meme.description ? 'pb-3' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        onTouchStart={(e) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}>
        {/* The size is known in advance: the thumbnail fills the frame until the full image arrives. */}
        <img key={meme.id} src={assetUrl(meme.url)} alt={meme.title} className="rounded-lg bg-white bg-cover"
          style={{ aspectRatio: ratio, width: `min(100%, ${meme.width}px, calc(100cqh * ${ratio}))`, backgroundImage: `url("${assetUrl(meme.thumb)}")` }} />
      </div>
      {/* At mid-screen whatever the length of the description, so that they stay under the mouse. */}
      {index > 0 && <button type="button" className={`${arrow} left-2 sm:left-5`} onClick={() => move(-1)} aria-label={t('Image précédente', 'Previous image')}><Icon name="chevron-left" size={24} /></button>}
      {index < list.length - 1 && <button type="button" className={`${arrow} right-2 sm:right-5`} onClick={() => move(1)} aria-label={t('Image suivante', 'Next image')}><Icon name="chevron-right" size={24} /></button>}
      {meme.description && (
        <div key={meme.id} tabIndex={0} role="region" aria-label="Description" className="max-h-[30dvh] shrink-0 overflow-y-auto border-t border-white/10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-20">
          <p className="mx-auto max-w-3xl whitespace-pre-line text-sm leading-relaxed text-white/85 [overflow-wrap:anywhere] sm:text-base [&_a]:text-white [&_a]:underline"><Linkify text={meme.description} /></p>
        </div>
      )}
    </div>,
    document.body
  );
}
