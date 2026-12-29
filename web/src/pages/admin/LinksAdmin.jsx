import { useRef, useState } from 'react';
import { api, assetUrl } from '../../lib/api.js';
import { useForm, useLoad, useTitle } from '../../lib/hooks.js';
import { hostOf } from '../../lib/format.js';
import { SECTIONS } from '../../lib/resources.js';
import { Button, Confirm, Empty, Field, LoadError, Modal, Notice, Skeleton, Spinner, useToast } from '../../components/ui.jsx';
import { Icon } from '../../components/Icon.jsx';
import { SaveStatus, SortableList, useSavedOrder } from '../../components/SortableList.jsx';
import { AdminOnly, SectionHeader } from './AdminLayout.jsx';

/** Gestion > Liens and Gestion > Boutique. */
export default function LinksAdmin({ section = 'liens' }) {
  useTitle(SECTIONS[section].title[0]);
  return <AdminOnly><LinksPage section={section} /></AdminOnly>;
}

function LinksPage({ section }) {
  const { title: [title], icon } = SECTIONS[section];
  const toast = useToast();
  const { data, error, loading, reload, setData } = useLoad(() => api(`/resources?section=${section}`).then((d) => d.resources), [section]);
  const [editing, setEditing] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const { status, saveOrder } = useSavedOrder('/admin/resources/order', reload, { section });
  const reorder = (next) => { setData(next); saveOrder(next.map((r) => r.id)); };

  return (
    <div>
      <SectionHeader title={title} actions={<>
        <SaveStatus status={status} />
        <Button icon="plus" onClick={() => setEditing({ title: '', url: 'https://', description: '', title_en: '', description_en: '', image: null })}>Ajouter un lien</Button>
      </>}>
        Les liens apparaissent sur la page « {title} » dans cet ordre. Pour le changer, faites glisser un lien par sa poignée ou utilisez les flèches. Un nouveau lien s'ajoute en tête de liste.
      </SectionHeader>
      {error && <LoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-64" />}
      {data?.length === 0 && <Empty icon={icon} title="Aucun lien" />}
      {data?.length > 0 && (
        <SortableList items={data} onReorder={reorder} onEdit={setEditing} onDelete={setDel}>
          {(r) => (
            <>
              <span className="hidden aspect-[40/21] w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-soft text-link sm:flex">
                {r.image ? <img src={assetUrl(r.image)} alt="" draggable={false} className="h-full w-full object-cover" /> : <Icon name={icon} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.title} <span className="font-normal text-muted">· {hostOf(r.url)}</span>{r.description && !r.description_en && <span className="pill pill-yellow ml-2">Anglais manquant</span>}</p>
                {r.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{r.description}</p>}
              </div>
            </>
          )}
        </SortableList>
      )}
      {editing && <LinkForm section={section} link={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} busy={busy} tone="danger" confirmLabel="Supprimer" title="Supprimer le lien"
        onConfirm={async () => {
          setBusy(true);
          try { await api(`/admin/resources/${del.id}`, { method: 'DELETE' }); toast('Lien supprimé'); setDel(null); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
        }}>
        <p>« {del?.title} » sera retiré de la page {title}.</p>
      </Confirm>
    </div>
  );
}

const isAddress = (url) => /^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url.trim());

function LinkForm({ section, link, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm({ title: link.title, url: link.url, description: link.description || '', title_en: link.title_en || '', description_en: link.description_en || '' });
  const preview = usePreview(link);
  const save = form.submit(async (v) => {
    // A new link, or one that now leads to another site, gets its image before it is saved.
    const { changed, image, error } = await preview.settle(v.url);
    const body = changed ? { ...v, image } : v;
    await api(link.id ? `/admin/resources/${link.id}` : '/admin/resources', { method: link.id ? 'PUT' : 'POST', body: link.id ? body : { ...body, section } });
    const done = link.id ? 'Lien enregistré' : 'Lien ajouté';
    toast(!image && error ? `${done}, sans aperçu. ${error}` : done);
    onSaved();
  });
  return (
    <Modal open onClose={onClose} title={link.id ? 'Modifier le lien' : 'Ajouter un lien'} footer={
      <><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={save} busy={form.busy}>Enregistrer</Button></>
    }>
      <form onSubmit={save} className="space-y-5" noValidate>
        {form.message && Object.keys(form.errors).length === 0 && <Notice tone="error">{form.message}</Notice>}
        <Field label="Titre" error={form.errors.title} htmlFor="title"><input className="input" {...form.field('title')} /></Field>
        <Field label="Adresse" error={form.errors.url} htmlFor="url"><input className="input" type="url" inputMode="url" {...form.field('url')} onBlur={(e) => preview.settle(e.target.value)} /></Field>
        <PreviewField preview={preview} url={form.values.url} error={form.errors.image} />
        <Field label="Description" error={form.errors.description} htmlFor="description"><textarea className="input" {...form.field('description')} /></Field>
        <Field label="Titre en anglais (facultatif)" error={form.errors.title_en} htmlFor="title_en" hint="Si le nom change en anglais. Vide, la page anglaise montre le titre ci-dessus."><input className="input" lang="en" {...form.field('title_en')} /></Field>
        <Field label="Description en anglais" error={form.errors.description_en} htmlFor="description_en" hint="Vide, la page anglaise montre la description en français."><textarea className="input" lang="en" {...form.field('description_en')} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

/**
 * The preview image being edited. Nothing is stored until the link is saved: the server returns the image
 * it made as a data: address, which goes back to it with the rest of the form.
 */
function usePreview(link) {
  const [image, setImage] = useState(link.image);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Kept outside the state so that saving right after a change always sees the latest choice.
  const now = useRef({ image: link.image, changed: false, manual: false, error: '', site: link.id ? hostOf(link.url) : null, job: null });

  const choose = (next) => {
    now.current.image = next;
    now.current.changed = true;
    setImage(next);
  };
  const fail = (message) => {
    now.current.error = message;
    setError(message);
  };

  /** Asks the server for an image. If another request or choice comes first, this answer is dropped. */
  const load = (options, onFail) => {
    const job = (async () => {
      try {
        const d = await api('/admin/resources/preview', { method: 'POST', ...options });
        if (now.current.job === job) choose(d.image);
      } catch (e) {
        if (now.current.job === job) {
          fail(e.message);
          onFail?.();
        }
      } finally {
        if (now.current.job === job) {
          now.current.job = null;
          setBusy(false);
        }
      }
    })();
    now.current.job = job;
    setBusy(true);
    fail('');
    return job;
  };

  const fetchFrom = (url, onFail) => {
    now.current.site = hostOf(url.trim());
    now.current.manual = false;
    return load({ body: { url: url.trim() } }, onFail);
  };

  return {
    image,
    busy,
    error,
    fetchFrom: (url) => fetchFrom(url),
    upload: (file) => {
      now.current.manual = true;
      const form = new FormData();
      form.append('file', file);
      return load({ form });
    },
    remove: () => {
      now.current.job = null;
      now.current.manual = true;
      setBusy(false);
      fail('');
      choose(null);
    },
    /**
     * Fetches the image if the address now leads to another site (unless the administrator chose or removed
     * the image), waits for it and returns what to save. The previous site's image never stays.
     */
    settle: async (url) => {
      const s = now.current;
      if (!s.manual && isAddress(url) && hostOf(url.trim()) !== s.site) fetchFrom(url, () => s.image && choose(null));
      while (s.job) await s.job;
      return s;
    },
  };
}

function PreviewField({ preview, url, error }) {
  const fileRef = useRef(null);
  const { image, busy } = preview;
  return (
    <div>
      <p className="label">Aperçu</p>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex aspect-[40/21] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sunken text-muted sm:w-60">
          {image ? <img src={assetUrl(image)} alt="Aperçu du lien" className="h-full w-full object-cover" /> : !busy && <span className="text-sm">Pas d'image</span>}
          {busy && <span className="absolute inset-0 flex items-center justify-center gap-2 bg-surface/80 text-sm text-ink" role="status"><Spinner size={16} /> Recherche…</span>}
        </div>
        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-start">
          <Button variant="secondary" size="sm" icon="refresh" disabled={busy || !isAddress(url)} onClick={() => preview.fetchFrom(url)}>Prendre l'image du site</Button>
          <Button variant="secondary" size="sm" icon="upload" disabled={busy} onClick={() => fileRef.current.click()}>Choisir un fichier</Button>
          {image && <Button variant="ghost" size="sm" icon="trash" disabled={busy} onClick={preview.remove}>Retirer</Button>}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" tabIndex={-1} aria-label="Fichier de l'aperçu"
        onChange={(e) => { const file = e.target.files[0]; e.target.value = ''; if (file) preview.upload(file); }} />
      {error || preview.error ? <p className="field-error">{error || preview.error}</p> : <p className="hint">L'image est prise sur le site du lien. Vous pouvez aussi choisir la vôtre.</p>}
    </div>
  );
}
