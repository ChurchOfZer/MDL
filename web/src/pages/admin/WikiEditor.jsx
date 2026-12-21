import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, assetUrl } from '../../lib/api.js';
import { useTitle } from '../../lib/hooks.js';
import { SIDES, placeHandles, quietestSide } from '../../lib/wiki.js';
import { Button, Field, Notice, Spinner, Switch, useToast } from '../../components/ui.jsx';
import { MarkdownEditor, uploadImage } from '../../components/MarkdownEditor.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminOnly } from './AdminLayout.jsx';

export default function WikiEditor() {
  return <AdminOnly><Editor /></AdminOnly>;
}

const MAX_IMAGES = 24;
const MAX_HANDLES = 40;
let nextKey = 1;
const keyed = (item) => ({ ...item, key: nextKey++ });

/** Moves item `i` of a list by `delta` places. */
const shift = (list, i, delta) => {
  const next = [...list];
  next.splice(i + delta, 0, next.splice(i, 1)[0]);
  return next;
};

function Editor() {
  const { id } = useParams();
  const isNew = !id;
  useTitle(isNew ? 'Nouvelle page du wiki' : 'Modifier la page du wiki');
  const navigate = useNavigate();
  const toast = useToast();
  const [page, setPage] = useState(isNew ? { title: '', keyword: '', body: '', published: true, images: [], handles: [] } : null);
  const [pages, setPages] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/wiki').then((d) => setPages(d.pages)).catch((e) => setLoadError(e.message));
    if (isNew) return;
    api(`/wiki/${id}`).then(({ page: p }) => setPage({
      ...p,
      images: p.images.map((img) => keyed(img)),
      handles: p.handles.map((h) => keyed({ page_id: h.page.id, side: h.side })),
    })).catch((e) => setLoadError(e.message));
  }, [id, isNew]);

  const set = (patch) => setPage((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }));

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const body = {
        title: page.title,
        keyword: page.keyword,
        body: page.body,
        published: page.published,
        images: page.images.map(({ url, caption }) => ({ url, caption })),
        handles: page.handles.map(({ page_id: pageId, side }) => ({ page_id: Number(pageId), side })),
      };
      const res = await api(isNew ? '/admin/wiki' : `/admin/wiki/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      setErrors({});
      toast(page.published ? 'Page publiée' : 'Brouillon enregistré');
      if (isNew) navigate(`/gestion/wiki/${res.page.id}`, { replace: true });
      else set({ slug: res.page.slug });
    } catch (e) {
      setErrors(e.fields || {});
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <Notice tone="error">{loadError}</Notice>;
  if (!page || !pages) return <div className="flex justify-center py-16 text-muted"><Spinner /></div>;

  const others = pages.filter((p) => String(p.id) !== String(id));

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button to="/gestion/wiki" variant="ghost" icon="arrow-left">Wiki</Button>
        <div className="flex flex-wrap items-center gap-4">
          <Switch id="published" checked={page.published} onChange={(v) => set({ published: v })} label="Publiée" />
          {!isNew && page.slug && <Button to={`/wiki/${page.slug}`} variant="secondary" icon="eye">Voir</Button>}
          <Button onClick={save} busy={busy}>{isNew ? 'Créer' : 'Enregistrer'}</Button>
        </div>
      </div>
      {message && <Notice tone="error" className="mb-5">{message}</Notice>}

      <div className="space-y-6">
        <Field error={errors.title} htmlFor="wiki-title">
          <input id="wiki-title" className="input !h-14 font-display !text-2xl font-bold" placeholder="Titre de la page" aria-label="Titre"
            value={page.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Mot-clé du sommaire" htmlFor="wiki-keyword" error={errors.keyword}
          hint="Facultatif. Affiché dans le sommaire et sur les poignées ; sinon le titre est utilisé.">
          <input id="wiki-keyword" className="input max-w-sm" maxLength={80} value={page.keyword} onChange={(e) => set({ keyword: e.target.value })}
            placeholder={page.title || 'Ex. : Propriété de soi'} />
        </Field>

        <MarkdownEditor id="wiki-body" label="Texte de la page" value={page.body} error={errors.body} minHeight="min-h-[18rem]"
          onChange={(body) => set({ body })}
          extraTools={(insert) => others.length > 0 && <WikiLinkPicker pages={others} onPick={(p) => insert('[', `](/wiki/${p.slug})`, p.keyword)} />}
          placeholder={'Écrivez en Markdown : **gras**, *italique*, [lien](https://exemple.org), listes…\n\nPour un lien vers une autre page du wiki, utilisez le bouton « Lien vers une page du wiki » de la barre d\'outils.'} />

        <Images images={page.images} error={errors.images}
          onChange={(images) => set((p) => ({ images: typeof images === 'function' ? images(p.images) : images }))} />
        <Handles handles={page.handles} pages={others} error={errors.handles} onChange={(handles) => set({ handles })} />
      </div>

      <div className="mt-8 flex justify-end">
        <Button onClick={save} busy={busy}>{isNew ? 'Créer la page' : 'Enregistrer'}</Button>
      </div>
    </div>
  );
}

/** Toolbar menu: inserts a link to another wiki page at the cursor. */
function WikiLinkPicker({ pages, onPick }) {
  return (
    <label className="relative flex h-9 items-center" title="Lien vers une page du wiki">
      <span className="sr-only">Lien vers une page du wiki</span>
      <Icon name="nodes" className="pointer-events-none absolute left-2.5 text-muted" />
      <select value="" onChange={(e) => { const p = pages.find((x) => String(x.id) === e.target.value); if (p) onPick(p); }}
        className="h-9 w-9 cursor-pointer appearance-none rounded-lg bg-transparent text-transparent hover:bg-sunken">
        <option value="" className="bg-surface text-ink">Lien vers une page du wiki…</option>
        {pages.map((p) => <option key={p.id} value={p.id} className="bg-surface text-ink">{p.keyword}</option>)}
      </select>
    </label>
  );
}

function Section({ title, description, children, error, actions }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-muted">{description}</p>
        </div>
        {actions}
      </div>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function MoveButtons({ index, count, onMove, label }) {
  return (
    <>
      <Button variant="ghost" size="sm" icon="arrow-up" aria-label={`Monter ${label}`} title="Monter" disabled={index === 0} onClick={() => onMove(-1)} />
      <Button variant="ghost" size="sm" icon="arrow-down" aria-label={`Descendre ${label}`} title="Descendre" disabled={index === count - 1} onClick={() => onMove(1)} />
    </>
  );
}

/** Image slots: addresses on the web (https://) or files sent to the site, in display order. */
function Images({ images, error, onChange }) {
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [uploading, setUploading] = useState(0);
  const fileInput = useRef(null);
  const full = images.length >= MAX_IMAGES;

  const addUrl = () => {
    const u = url.trim();
    if (!/^https:\/\/\S+$/i.test(u)) { toast('Indiquez une adresse qui commence par https://', 'error'); return; }
    onChange([...images, keyed({ url: u, caption: '' })]);
    setUrl('');
  };

  const upload = async (files) => {
    const list = [...files].slice(0, MAX_IMAGES - images.length);
    if (!list.length) return;
    setUploading(list.length);
    const added = [];
    for (const f of list) {
      try {
        added.push(keyed({ url: await uploadImage(f), caption: '' }));
      } catch (e) {
        toast(`${f.name} : ${e.message}`, 'error');
      }
      setUploading((n) => n - 1);
    }
    // Uploads finish after other edits may have happened: add to the latest list.
    if (added.length) onChange((current) => [...current, ...added]);
  };

  const update = (i, patch) => onChange(images.map((img, j) => (j === i ? { ...img, ...patch } : img)));

  return (
    <Section title="Images" error={error}
      description={`Affichées sous le texte, deux par ligne, dans cet ordre (${MAX_IMAGES} au maximum). Envoyez un fichier ou collez l'adresse d'une image sur le web.`}>
      {images.length > 0 && (
        <ul className="mb-4 divide-y divide-line rounded-xl border border-line">
          {images.map((img, i) => (
            <li key={img.key} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
              <span className="w-6 text-center text-sm font-semibold tabular-nums text-muted">{i + 1}</span>
              <a href={assetUrl(img.url)} target="_blank" rel="noopener noreferrer" className="shrink-0">
                <img src={assetUrl(img.url)} alt="" referrerPolicy="no-referrer" className="h-16 w-24 rounded-lg border border-line bg-sunken object-cover" />
              </a>
              <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                <p className="truncate text-xs text-muted" title={img.url}>{/^https?:/i.test(img.url) ? img.url : 'Fichier envoyé sur le site'}</p>
                <input className="input !h-9" aria-label={`Légende de l'image ${i + 1}`} placeholder="Légende (facultative)" maxLength={200}
                  value={img.caption} onChange={(e) => update(i, { caption: e.target.value })} />
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <MoveButtons index={i} count={images.length} label={`l'image ${i + 1}`} onMove={(d) => onChange(shift(images, i, d))} />
                <Button variant="ghost" size="sm" icon="trash" aria-label={`Retirer l'image ${i + 1}`} title="Retirer" onClick={() => onChange(images.filter((_, j) => j !== i))} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex flex-1 gap-2">
          <input id="wiki-image-url" className="input flex-1" type="url" inputMode="url" placeholder="https://… adresse d'une image" disabled={full}
            value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} aria-label="Adresse d'une image" />
          <Button variant="secondary" icon="plus" disabled={full || !url.trim()} onClick={addUrl}>Ajouter</Button>
        </div>
        <Button variant="secondary" icon="upload" busy={uploading > 0} disabled={full} onClick={() => fileInput.current.click()}>Envoyer des fichiers</Button>
        <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { upload(e.target.files || []); e.target.value = ''; }} />
      </div>
    </Section>
  );
}

/** Handles: one per linked page, placed on a side of the page box, spread out in list order. */
function Handles({ handles, pages, error, onChange }) {
  const used = new Set(handles.map((h) => String(h.page_id)));
  const free = pages.filter((p) => !used.has(String(p.id)));
  const spots = placeHandles(handles);
  const byId = Object.fromEntries(pages.map((p) => [String(p.id), p]));

  const add = () => {
    if (!free.length) return;
    onChange([...handles, keyed({ page_id: free[0].id, side: quietestSide(handles) })]);
  };
  const update = (i, patch) => onChange(handles.map((h, j) => (j === i ? { ...h, ...patch } : h)));

  return (
    <Section title="Poignées" error={error}
      description="Les points autour de la page. Au survol, chacun montre un aperçu de sa page ; un clic sur l'aperçu ouvre cette page à la place."
      actions={<Button variant="secondary" icon="plus" disabled={!free.length || handles.length >= MAX_HANDLES} onClick={add}>Ajouter une poignée</Button>}>
      {pages.length === 0 && <p className="text-sm text-muted">Créez d'abord d'autres pages : une poignée mène toujours à une autre page du wiki.</p>}
      {pages.length > 0 && handles.length === 0 && <p className="text-sm text-muted">Aucune poignée pour l'instant.</p>}
      {handles.length > 0 && (
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          {/* Where the dots will be, numbered like the list. */}
          <div className="mx-auto w-48 shrink-0 p-3 md:mx-0" aria-hidden="true">
            <div className="relative aspect-[4/5] rounded-lg border-2 border-ink/70 bg-sunken">
              <span className="absolute inset-x-3 top-4 h-2 w-2/3 rounded bg-line-strong" />
              <span className="absolute inset-x-3 top-9 h-1.5 rounded bg-line" />
              <span className="absolute inset-x-3 top-12 h-1.5 w-4/5 rounded bg-line" />
              <span className="absolute inset-x-3 bottom-4 grid h-1/3 grid-cols-2 gap-1"><span className="rounded bg-line" /><span className="rounded bg-line" /></span>
              {spots.map((s, i) => (
                <span key={handles[i].key} style={{ left: `${s.left}%`, top: `${s.top}%` }}
                  className="absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-[0.625rem] font-bold text-surface ring-2 ring-surface">{i + 1}</span>
              ))}
            </div>
          </div>
          <ul className="min-w-0 flex-1 divide-y divide-line rounded-xl border border-line">
            {handles.map((h, i) => {
              const target = byId[String(h.page_id)];
              return (
                <li key={h.key} className="flex flex-wrap items-center gap-2 p-3 sm:flex-nowrap">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-surface">{i + 1}</span>
                  <select className="input !h-10 min-w-0 flex-1 basis-40" aria-label={`Page de la poignée ${i + 1}`} value={String(h.page_id)}
                    onChange={(e) => update(i, { page_id: Number(e.target.value) })}>
                    {!target && <option value={String(h.page_id)}>Page supprimée</option>}
                    {pages.filter((p) => String(p.id) === String(h.page_id) || !used.has(String(p.id))).map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.keyword}{p.published ? '' : ' (brouillon)'}</option>
                    ))}
                  </select>
                  <select className="input !h-10 w-32 shrink-0" aria-label={`Côté de la poignée ${i + 1}`} value={h.side} onChange={(e) => update(i, { side: e.target.value })}>
                    {SIDES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <MoveButtons index={i} count={handles.length} label={`la poignée ${i + 1}`} onMove={(d) => onChange(shift(handles, i, d))} />
                    <Button variant="ghost" size="sm" icon="trash" aria-label={`Retirer la poignée ${i + 1}`} title="Retirer" onClick={() => onChange(handles.filter((_, j) => j !== i))} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Section>
  );
}
